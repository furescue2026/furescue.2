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

  // DATABASE_URL uses Supabase's transaction pooler. Keep a small pool per
  // process (large pools multiply across serverless invocations and hit
  // EMAXCONN) but keep idle sockets alive long enough to avoid paying the
  // TCP/TLS reconnect cost on every request.
  const adapter = new PrismaPg({
    connectionString: url.toString(),
    ssl: { rejectUnauthorized: false },
    max: env.NODE_ENV === "production" ? 2 : 4,
    idleTimeoutMillis: 60_000,
    connectionTimeoutMillis: 15_000,
  });

  return new PrismaClient({
    adapter,
    // Leave headroom for a busy pool before a mutation times out.
    transactionOptions: { maxWait: 15_000, timeout: 30_000 },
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
