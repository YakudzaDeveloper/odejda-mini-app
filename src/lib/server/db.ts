import "server-only";
import { Pool, type PoolClient, types } from "pg";
import { attachDatabasePool } from "@vercel/functions";
import { env } from "./env";
import { errors } from "./errors";
import { SCHEMA_SQL, SCHEMA_VERSION } from "./schema";

// int8 (bigint) va numeric qiymatlarni oddiy son sifatida o'qiymiz (Telegram ID va so'm summalari 2^53 dan kichik)
types.setTypeParser(20, (v) => Number(v));
types.setTypeParser(1700, (v) => Number(v));

const globalForDb = globalThis as unknown as { __odejdaPool?: Pool };

function getPool(): Pool {
  if (globalForDb.__odejdaPool) return globalForDb.__odejdaPool;
  const url = env.DATABASE_URL;
  if (!url) throw errors.dbNotConfigured();
  const pool = new Pool({
    connectionString: url,
    max: 5,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 15_000,
  });
  pool.on("error", (err) => console.error("[db] pool xatosi:", err.message));
  try {
    attachDatabasePool(pool);
  } catch {
    // Vercel'dan tashqarida (lokal) — e'tiborsiz qoldiramiz
  }
  globalForDb.__odejdaPool = pool;
  return pool;
}

export type Queryable = {
  query: PoolClient["query"];
};

let schemaPromise: Promise<void> | null = null;

/** Jadvallar mavjudligini ta'minlaydi (har bir server nusxasida bir marta tekshiriladi) */
export function ensureSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = migrate().catch((err) => {
      schemaPromise = null;
      throw err;
    });
  }
  return schemaPromise;
}

async function migrate(): Promise<void> {
  const pool = getPool();
  const current = await pool
    .query<{ value: string }>("SELECT value FROM app_meta WHERE key = 'schema_version'")
    .then((r) => r.rows[0]?.value ?? null)
    .catch(() => null);
  if (current === SCHEMA_VERSION) return;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(727274)");
    await client.query(SCHEMA_SQL);
    await client.query(
      `INSERT INTO app_meta (key, value) VALUES ('schema_version', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [SCHEMA_VERSION],
    );
    await client.query("COMMIT");
    console.log(`[db] sxema ${SCHEMA_VERSION}-versiyaga yangilandi`);
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  try {
    const { applyDemoTranslations, seedDemoIfEmpty } = await import("./demo");
    await seedDemoIfEmpty();
    await applyDemoTranslations();
    await rawQuery(
      `INSERT INTO app_meta (key, value) VALUES ('catalog_version', $1)
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [Date.now().toString(36)],
    );
  } catch (err) {
    console.error("[db] namuna maʼlumotlarni qoʻshishda xato:", err);
  }
}

export async function q<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  await ensureSchema();
  const res = await getPool().query(text, params);
  return res.rows as T[];
}

export async function q1<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await q<T>(text, params);
  return rows[0] ?? null;
}

export type Tx = {
  q<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
  q1<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T | null>;
};

/** Tranzaksiya ichida bajarish */
export async function tx<T>(fn: (t: Tx) => Promise<T>): Promise<T> {
  await ensureSchema();
  const client = await getPool().connect();
  const t: Tx = {
    async q(text, params = []) {
      const r = await client.query(text, params);
      return r.rows;
    },
    async q1(text, params = []) {
      const r = await client.query(text, params);
      return r.rows[0] ?? null;
    },
  };
  try {
    await client.query("BEGIN");
    const result = await fn(t);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Raw (sxema tekshiruvisiz) so'rov — faqat migratsiya/seed uchun */
export async function rawQuery<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const res = await getPool().query(text, params);
  return res.rows as T[];
}
