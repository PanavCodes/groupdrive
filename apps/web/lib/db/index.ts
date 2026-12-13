import "server-only";
import { ensureMigrated, getDb, schema, withRlsContext, type AppDb, type RlsContext, type RlsRole } from "./client";

export async function getServerDb(): Promise<AppDb> {
  await ensureMigrated();
  return getDb();
}

export { getDb, schema, withRlsContext };
export type { AppDb, RlsContext, RlsRole };
