import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type AppDb = PostgresJsDatabase<typeof schema>;

export type RlsRole = "anon" | "buyer" | "dealer" | "admin";

export interface RlsContext {
  userId?: string | null;
  role: RlsRole;
  dealerId?: string | null;
}

const PG_ROLE_MAP: Record<RlsRole, string> = {
  anon: "convoy_anon",
  buyer: "convoy_buyer",
  dealer: "convoy_dealer",
  admin: "convoy_admin",
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function findRepoRoot(startDir: string): string {
  let current = path.resolve(startDir);
  for (let i = 0; i < 6; i += 1) {
    if (fs.existsSync(path.join(current, "pnpm-workspace.yaml"))) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return startDir;
}

interface GlobalDbCache {
  pgliteClients?: Map<string, PGlite>;
  pgClients?: Map<string, ReturnType<typeof postgres>>;
  dbInstances?: Map<string, AppDb>;
  migratedKeys?: Set<string>;
  inFlightMigrations?: Map<string, Promise<void>>;
}

const globalForDb = globalThis as unknown as { __convoyDb?: GlobalDbCache };
const cache: GlobalDbCache = (globalForDb.__convoyDb ??= {
  pgliteClients: new Map(),
  pgClients: new Map(),
  dbInstances: new Map(),
  migratedKeys: new Set(),
  inFlightMigrations: new Map(),
});

function splitSqlStatements(sqlText: string): string[] {
  return sqlText
    .split(/;\s*(?:\r?\n|$)/)
    .map((stmt) =>
      stmt
        .split(/\r?\n/)
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .trim()
    )
    .filter(Boolean);
}

async function execStatementsIndividuallyPglite(client: PGlite, sqlText: string): Promise<void> {
  for (const stmt of splitSqlStatements(sqlText)) {
    await client.exec(`${stmt};`);
  }
}

async function execStatementsIndividuallyPostgres(
  sqlConn: ReturnType<typeof postgres>,
  sqlText: string
): Promise<void> {
  for (const stmt of splitSqlStatements(sqlText)) {
    await sqlConn.unsafe(`${stmt};`);
  }
}

function resolveDatabaseUrl(overrideUrl?: string): string {
  return overrideUrl ?? process.env.DATABASE_URL ?? "pglite://./db/.local-pgdata";
}

/**
 * `pglite://demo` runs the frontend-only Vercel deploy: an in-memory Postgres
 * loaded from the seeded snapshot built by `pnpm demo:snapshot`. Writes live only
 * as long as the serverless instance, which is fine for a demo with no backend.
 */
export const DEMO_DATABASE_URL = "pglite://demo";
export const DEMO_SNAPSHOT_RELATIVE_PATH = path.join("apps", "web", "demo", "pgdata.tar.gz");

function loadDemoSnapshot(): Blob {
  const repoRoot = findRepoRoot(process.cwd());
  const candidates = [
    path.join(repoRoot, DEMO_SNAPSHOT_RELATIVE_PATH),
    path.join(process.cwd(), "demo", "pgdata.tar.gz"),
  ];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) {
    throw new Error("Demo database snapshot missing. Run `pnpm demo:snapshot` before `pnpm build`.");
  }
  return new Blob([fs.readFileSync(found)]);
}

function resolvePgliteDir(url: string): string {
  if (url === "pglite://memory") {
    return "memory://";
  }
  if (url === DEMO_DATABASE_URL) {
    return "demo://";
  }
  const relPath = url.replace(/^pglite:\/\//, "");
  const repoRoot = findRepoRoot(process.cwd());
  const fullPath = path.isAbsolute(relPath) ? relPath : path.resolve(repoRoot, relPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  return fullPath;
}

export function getDb(overrideUrl?: string): AppDb {
  const url = resolveDatabaseUrl(overrideUrl);
  const existing = cache.dbInstances?.get(url);
  if (existing) return existing;

  if (url.startsWith("pglite://")) {
    const dataDir = resolvePgliteDir(url);
    const client =
      dataDir === "memory://"
        ? new PGlite()
        : cache.pgliteClients?.get(dataDir) ??
          (dataDir === "demo://" ? new PGlite({ loadDataDir: loadDemoSnapshot() }) : new PGlite(dataDir));
    if (dataDir !== "memory://") {
      cache.pgliteClients?.set(dataDir, client);
    }
    const db = drizzlePglite(client, { schema }) as unknown as AppDb;
    if (url !== "pglite://memory") {
      cache.dbInstances?.set(url, db);
    }
    return db;
  }

  const pgClient = cache.pgClients?.get(url) ?? postgres(url, { prepare: false });
  cache.pgClients?.set(url, pgClient);
  const db = drizzlePostgres(pgClient, { schema });
  cache.dbInstances?.set(url, db);
  return db;
}

export async function runSqlScript(sqlText: string, overrideUrl?: string): Promise<void> {
  const url = resolveDatabaseUrl(overrideUrl);
  if (url.startsWith("pglite://")) {
    getDb(url);
    const dataDir = resolvePgliteDir(url);
    const client = cache.pgliteClients?.get(dataDir);
    if (!client) {
      throw new Error("PGlite client unavailable");
    }
    await client.exec(sqlText);
    return;
  }
  const directUrl = process.env.DATABASE_DIRECT_URL ?? url;
  const sqlConn = postgres(directUrl, { max: 1 });
  try {
    await sqlConn.unsafe(sqlText);
  } finally {
    await sqlConn.end();
  }
}

export async function ensureMigrated(
  overrideUrl?: string,
  options?: { force?: boolean }
): Promise<void> {
  const url = resolveDatabaseUrl(overrideUrl);
  const force = options?.force === true;
  if (!force && url !== "pglite://memory" && cache.migratedKeys?.has(url)) {
    return;
  }

  const inflight = cache.inFlightMigrations?.get(url);
  if (inflight) {
    await inflight;
    if (!force) {
      return;
    }
  }

  const runMigration = (async () => {
    const repoRoot = findRepoRoot(process.cwd());
    const migration001Path = path.join(repoRoot, "db", "migrations", "0001_initial.sql");
    const migration002Path = path.join(repoRoot, "db", "migrations", "0002_contact_and_waitlist.sql");
    const migration003Path = path.join(repoRoot, "db", "migrations", "0003_auth_password_oauth.sql");
    const migration001Sql = fs.readFileSync(migration001Path, "utf8");
    const migration002Sql = fs.readFileSync(migration002Path, "utf8");
    const migration003Sql = fs.readFileSync(migration003Path, "utf8");

    if (url.startsWith("pglite://")) {
      getDb(url);
      const dataDir = resolvePgliteDir(url);
      const client = cache.pgliteClients?.get(dataDir);
      if (!client) {
        throw new Error("PGlite client unavailable");
      }
      if (!force) {
        const res = await client.query<{ has_initial: boolean; has_v2: boolean; has_v3: boolean }>(
          "SELECT to_regclass('public.deletion_requests') IS NOT NULL AS has_initial, to_regclass('public.city_waitlist') IS NOT NULL AS has_v2, to_regclass('public.auth_attempts') IS NOT NULL AS has_v3"
        );
        const state = res.rows[0];
        if (state?.has_initial && state?.has_v2 && state?.has_v3) {
          cache.migratedKeys?.add(url);
          return;
        }
        if (state?.has_initial) {
          if (!state.has_v2) await client.exec(migration002Sql);
          if (!state.has_v3) await execStatementsIndividuallyPglite(client, migration003Sql);
          cache.migratedKeys?.add(url);
          return;
        }
      }
      await client.exec(migration001Sql);
      await client.exec(migration002Sql);
      await execStatementsIndividuallyPglite(client, migration003Sql);
      cache.migratedKeys?.add(url);
      return;
    }

    const directUrl = process.env.DATABASE_DIRECT_URL ?? url;
    const sqlConn = postgres(directUrl, { max: 1, onnotice: () => {} });
    try {
      await sqlConn`SELECT pg_advisory_lock(8842101)`;
      try {
        if (!force) {
          const rows = await sqlConn<{ has_initial: boolean; has_v2: boolean; has_v3: boolean }[]>`
            SELECT to_regclass('public.deletion_requests') IS NOT NULL AS has_initial,
                   to_regclass('public.city_waitlist') IS NOT NULL AS has_v2,
                   to_regclass('public.auth_attempts') IS NOT NULL AS has_v3
          `;
          const state = rows[0];
          if (state?.has_initial && state?.has_v2 && state?.has_v3) {
            cache.migratedKeys?.add(url);
            return;
          }
          if (state?.has_initial) {
            if (!state.has_v2) await sqlConn.unsafe(migration002Sql);
            if (!state.has_v3) await execStatementsIndividuallyPostgres(sqlConn, migration003Sql);
            cache.migratedKeys?.add(url);
            return;
          }
        }
        await sqlConn.unsafe(migration001Sql);
        await sqlConn.unsafe(migration002Sql);
        await execStatementsIndividuallyPostgres(sqlConn, migration003Sql);
        cache.migratedKeys?.add(url);
      } finally {
        await sqlConn`SELECT pg_advisory_unlock(8842101)`.catch(() => {});
      }
    } finally {
      await sqlConn.end();
    }
  })();

  cache.inFlightMigrations?.set(url, runMigration);
  try {
    await runMigration;
  } finally {
    if (cache.inFlightMigrations?.get(url) === runMigration) {
      cache.inFlightMigrations.delete(url);
    }
  }
}

/**
 * Creates an isolated in-memory Postgres instance (with full schema & RLS active)
 * for deterministic integration tests without touching local dev data.
 */
export async function createTestDb(): Promise<{ db: AppDb; close: () => Promise<void> }> {
  const client = new PGlite();
  const repoRoot = findRepoRoot(process.cwd());
  const migration001Sql = fs.readFileSync(
    path.join(repoRoot, "db", "migrations", "0001_initial.sql"),
    "utf8"
  );
  const migration002Sql = fs.readFileSync(
    path.join(repoRoot, "db", "migrations", "0002_contact_and_waitlist.sql"),
    "utf8"
  );
  const migration003Sql = fs.readFileSync(
    path.join(repoRoot, "db", "migrations", "0003_auth_password_oauth.sql"),
    "utf8"
  );
  await client.exec(migration001Sql);
  await client.exec(migration002Sql);
  await execStatementsIndividuallyPglite(client, migration003Sql);
  const db = drizzlePglite(client, { schema }) as unknown as AppDb;
  return {
    db,
    close: async () => {
      await client.close();
    },
  };
}

/**
 * Executes a callback inside a transaction scoped to a strict PostgreSQL RLS role
 * (`convoy_anon | convoy_buyer | convoy_dealer | convoy_admin`) and session claims.
 */
export async function withRlsContext<T>(
  db: AppDb,
  ctx: RlsContext,
  fn: (tx: AppDb) => Promise<T>
): Promise<T> {
  const pgRole = PG_ROLE_MAP[ctx.role];
  if (!pgRole) {
    throw new Error(`Invalid RLS role: ${String(ctx.role)}`);
  }
  const safeUserId = ctx.userId ? assertUuid(ctx.userId, "userId") : "";
  const safeDealerId = ctx.dealerId ? assertUuid(ctx.dealerId, "dealerId") : "";

  return await db.transaction(async (tx) => {
    await tx.execute(sql.raw(`SET LOCAL ROLE ${pgRole}`));
    await tx.execute(sql`SELECT set_config('app.current_user_id', ${safeUserId}, true)`);
    await tx.execute(sql`SELECT set_config('app.current_user_role', ${ctx.role}, true)`);
    await tx.execute(sql`SELECT set_config('app.current_dealer_id', ${safeDealerId}, true)`);
    return await fn(tx as unknown as AppDb);
  });
}

function assertUuid(value: string, field: string): string {
  if (!UUID_REGEX.test(value)) {
    throw new Error(`Expected valid UUID for ${field}`);
  }
  return value;
}

export async function closeAllDbClients(): Promise<void> {
  if (cache.pgliteClients) {
    for (const client of cache.pgliteClients.values()) {
      await client.close();
    }
    cache.pgliteClients.clear();
  }
  if (cache.pgClients) {
    for (const pgConn of cache.pgClients.values()) {
      await pgConn.end();
    }
    cache.pgClients.clear();
  }
  cache.dbInstances?.clear();
}

export { schema };
