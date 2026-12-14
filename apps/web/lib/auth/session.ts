import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { getServerDb, schema, type AppDb } from "@/lib/db";
import { hashDeterministicToken } from "@/lib/privacy/crypto";
import { getEnv } from "@/lib/validators/env";

export const SESSION_COOKIE_NAME = "convoy_session";

export interface SessionPayload {
  sid: string;
  userId: string;
  role: "buyer" | "dealer" | "admin";
  dealerId: string | null;
  publicDisplayName: string;
  publicHandle: string;
  hasVerifiedPhone: boolean;
  exp: number;
}

function signPayload(dataB64: string): string {
  const env = getEnv();
  return crypto.createHmac("sha256", env.SESSION_SECRET).update(dataB64).digest("base64url");
}

export function encodeSessionCookie(payload: SessionPayload): string {
  const json = JSON.stringify(payload);
  const dataB64 = Buffer.from(json, "utf8").toString("base64url");
  const sig = signPayload(dataB64);
  return `${dataB64}.${sig}`;
}

export function decodeSessionCookie(raw: string): SessionPayload | null {
  const parts = raw.split(".");
  if (parts.length !== 2) return null;
  const [dataB64, sig] = parts as [string, string];
  const expected = signPayload(dataB64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(dataB64, "base64url").toString("utf8")) as SessionPayload;
    if (!parsed.sid || !parsed.userId || !parsed.role || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Lightweight cookie session read for layout navigation rendering.
 */
export async function getSessionFromCookie(): Promise<SessionPayload | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE_NAME)?.value;
  if (!raw) return null;
  return decodeSessionCookie(raw);
}

/**
 * Authoritative DB-backed session check for API routes, server actions, and private pages.
 * Confirms the session token is active and not revoked in `user_sessions`.
 */
export async function getVerifiedSession(): Promise<SessionPayload | null> {
  const cookieSession = await getSessionFromCookie();
  if (!cookieSession) return null;

  const db = await getServerDb();
  const tokenHash = hashDeterministicToken(cookieSession.sid);
  const rows = await db
    .select({
      id: schema.userSessions.id,
      userId: schema.users.id,
      role: schema.users.role,
      publicDisplayName: schema.users.publicDisplayName,
      publicHandle: schema.users.publicHandle,
      phoneEncrypted: schema.users.phoneEncrypted,
      deletedAt: schema.users.deletedAt,
    })
    .from(schema.userSessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.userSessions.userId))
    .where(
      and(
        eq(schema.userSessions.tokenHash, tokenHash),
        isNull(schema.userSessions.revokedAt),
        gt(schema.userSessions.expiresAt, new Date())
      )
    )
    .limit(1);

  const row = rows[0];
  if (!row || row.deletedAt) return null;

  let dealerId: string | null = null;
  if (row.role === "dealer") {
    const dealerRows = await db
      .select({ id: schema.dealers.id })
      .from(schema.dealers)
      .where(eq(schema.dealers.ownerUserId, row.userId))
      .limit(1);
    dealerId = dealerRows[0]?.id ?? null;
  }

  return {
    sid: cookieSession.sid,
    userId: row.userId,
    role: row.role,
    dealerId,
    publicDisplayName: row.publicDisplayName,
    publicHandle: row.publicHandle,
    hasVerifiedPhone: Boolean(row.phoneEncrypted),
    exp: cookieSession.exp,
  };
}

export async function createServerSession(userId: string): Promise<SessionPayload> {
  const db = await getServerDb();
  const userRows = await db
    .select({
      id: schema.users.id,
      role: schema.users.role,
      publicDisplayName: schema.users.publicDisplayName,
      publicHandle: schema.users.publicHandle,
      phoneEncrypted: schema.users.phoneEncrypted,
    })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);

  const user = userRows[0];
  if (!user) {
    throw new Error("Cannot issue session for missing user");
  }

  let dealerId: string | null = null;
  if (user.role === "dealer") {
    const dealerRows = await db
      .select({ id: schema.dealers.id })
      .from(schema.dealers)
      .where(eq(schema.dealers.ownerUserId, user.id))
      .limit(1);
    dealerId = dealerRows[0]?.id ?? null;
  }

  const rawSid = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashDeterministicToken(rawSid);
  const expiresAt = new Date(Date.now() + 7 * 86_400_000);

  await db.insert(schema.userSessions).values({
    userId: user.id,
    tokenHash,
    expiresAt,
  });

  const payload: SessionPayload = {
    sid: rawSid,
    userId: user.id,
    role: user.role,
    dealerId,
    publicDisplayName: user.publicDisplayName,
    publicHandle: user.publicHandle,
    hasVerifiedPhone: Boolean(user.phoneEncrypted),
    exp: expiresAt.getTime(),
  };

  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, encodeSessionCookie(payload), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });

  return payload;
}

export async function revokeAllUserSessions(
  db: AppDb,
  userId: string,
  preserveTokenHash?: string
): Promise<void> {
  const now = new Date();
  await db
    .update(schema.userSessions)
    .set({ revokedAt: now })
    .where(
      preserveTokenHash
        ? and(
            eq(schema.userSessions.userId, userId),
            isNull(schema.userSessions.revokedAt),
            sql`${schema.userSessions.tokenHash} <> ${preserveTokenHash}`
          )
        : and(eq(schema.userSessions.userId, userId), isNull(schema.userSessions.revokedAt))
    );
}

export async function revokeCurrentSession(): Promise<void> {
  const session = await getSessionFromCookie();
  if (session) {
    const db = await getServerDb();
    const tokenHash = hashDeterministicToken(session.sid);
    await db
      .update(schema.userSessions)
      .set({ revokedAt: new Date() })
      .where(eq(schema.userSessions.tokenHash, tokenHash));
  }
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}
