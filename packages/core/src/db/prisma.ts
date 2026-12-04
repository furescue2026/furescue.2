import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.ts";
import { env } from "../config/env.ts";

/**
 * Single Prisma client per process. Reused across hot reloads in development
 * to avoid exhausting Supabase connection slots.
 */
const globalForPrisma = globalThis as unknown as {
  __furescuePrisma?: PrismaClient;
};

function createPrismaClient(): PrismaClient {
  // Supabase/Supavisor presents a self-signed chain. `sslmode=require` in the
  // URL is interpreted as verify-full by newer pg versions, so strip the SSL
  // query params and set the TLS behaviour explicitly on the pool.
  const url = new URL(env.DATABASE_URL);
  url.searchParams.delete("sslmode");
  url.searchParams.delete("uselibpqcompat");

  // DATABASE_URL uses Supabase's transaction pooler, so each process only needs
  // a tiny pool. Large per-process pools multiply across serverless invocations
  // and dev workers and exhaust the pooler's client limit (EMAXCONN).
  const adapter = new PrismaPg({
    connectionString: url.toString(),
    ssl: { rejectUnauthorized: false },
    max: env.NODE_ENV === "production" ? 1 : 2,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 15_000,
    allowExitOnIdle: true,
  });

  return new PrismaClient({
    adapter,
    // Wait longer for a free pooled connection before starting a transaction;
    // Supabase's pooler can briefly saturate under dashboard refresh bursts.
    transactionOptions: { maxWait: 10_000, timeout: 15_000 },
    log: env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export const prisma: PrismaClient = globalForPrisma.__furescuePrisma ?? createPrismaClient();

// Cache on globalThis in every environment: serverless instances and dev
// hot-reloads both reuse the same client instead of opening a new pool.
globalForPrisma.__furescuePrisma = prisma;

export type Db = PrismaClient;
export { PrismaClient } from "../generated/prisma/client.ts";
export type { Prisma } from "../generated/prisma/client.ts";
