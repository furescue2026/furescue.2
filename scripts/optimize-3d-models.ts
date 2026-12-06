import "dotenv/config";

import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import { PrismaPg } from "@prisma/adapter-pg";
import { createClient } from "@supabase/supabase-js";

import { PrismaClient } from "../packages/core/src/generated/prisma/client.ts";

/**
 * One-off optimizer for stored 3D models.
 *
 * Tripo's default output can be ~1.4M faces / ~40 MB, which is slow to load
 * and can crash Android WebViews. This downloads each animal's `.glb`,
 * simplifies + meshopt-compresses the mesh, converts textures to WebP, uploads
 * the result to Supabase Storage and repoints the animal at the new file.
 *
 * Usage:
 *   npm run db:optimize-3d                 # models bigger than 6 MB
 *   npm run db:optimize-3d -- --min-mb=0   # every model
 *   npm run db:optimize-3d -- --dry-run    # optimize but do not upload/update
 *   npm run db:optimize-3d -- --list-only  # just print the stored URLs
 *
 * Models whose link has already expired (old Tripo URLs) cannot be optimized;
 * regenerate those from the admin console instead.
 */

const BUCKET = process.env.SUPABASE_STORAGE_BUCKET ?? "furescue-media";

function flagValue(name: string): string | undefined {
  const prefix = `${name}=`;
  const arg = process.argv.find((value) => value.startsWith(prefix));
  return arg?.slice(prefix.length);
}

const DRY_RUN = process.argv.includes("--dry-run");
const LIST_ONLY = process.argv.includes("--list-only");
const MIN_MB = Number(flagValue("--min-mb") ?? 6);
const MIN_BYTES = Number.isFinite(MIN_MB) ? MIN_MB * 1024 * 1024 : 6 * 1024 * 1024;

const adapter = new PrismaPg({
  connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required to upload optimized models.",
  );
}

const storage = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function npxCommand(): string {
  return process.platform === "win32" ? "npx.cmd" : "npx";
}

/** Runs `gltf-transform optimize` (meshopt + WebP textures + simplification). */
function optimizeGltf(input: string, output: string): Promise<void> {
  const args = [
    "--yes",
    "gltf-transform",
    "optimize",
    input,
    output,
    "--compress",
    "meshopt",
    "--texture-compress",
    "webp",
    "--texture-size",
    "1024",
    "--simplify",
    "true",
    // Target ~10% of the original vertices, but never distort beyond 1% of
    // the model's extent.
    "--simplify-ratio",
    "0.1",
    "--simplify-error",
    "0.01",
  ];

  return new Promise((resolve, reject) => {
    const child = spawn(npxCommand(), args, {
      stdio: ["ignore", "ignore", "inherit"],
      shell: process.platform === "win32",
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`gltf-transform exited with code ${code}`));
    });
  });
}

async function download(url: string, destination: string): Promise<void> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok || !response.body) {
    throw new Error(`HTTP ${response.status}`);
  }
  await pipeline(Readable.fromWeb(response.body as never), createWriteStream(destination));
}

function mb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function main() {
  const animals = await prisma.animal.findMany({
    where: { model3dUrl: { not: null }, deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      animalCode: true,
      name: true,
      model3dUrl: true,
    },
  });

  console.log(
    `Checking ${animals.length} animal(s) with a 3D model ` +
      `(min ${MIN_MB} MB, ${DRY_RUN ? "dry run" : "upload enabled"}).`,
  );

  if (LIST_ONLY) {
    for (const animal of animals) {
      console.log(`- ${animal.animalCode} (${animal.name ?? "unnamed"}): ${animal.model3dUrl}`);
    }
    await prisma.$disconnect();
    return;
  }

  const workDir = await mkdtemp(path.join(tmpdir(), "furescue-models-"));
  let optimized = 0;
  let skipped = 0;
  let failed = 0;
  let savedBytes = 0;

  try {
    for (const animal of animals) {
      const sourceUrl = animal.model3dUrl;
      if (!sourceUrl) continue;

      const label = `${animal.animalCode} (${animal.name ?? "unnamed"})`;
      const input = path.join(workDir, `${animal.id}-input.glb`);
      const output = path.join(workDir, `${animal.id}-output.glb`);

      try {
        await download(sourceUrl, input);
        const sourceSize = (await stat(input)).size;

        if (sourceSize < MIN_BYTES) {
          console.log(`- ${label}: ${mb(sourceSize)}, already small — skipped`);
          skipped += 1;
          continue;
        }

        console.log(`- ${label}: optimizing ${mb(sourceSize)}…`);
        await optimizeGltf(input, output);
        const outputSize = (await stat(output)).size;

        // Skip when the optimizer did not meaningfully help.
        if (outputSize >= sourceSize * 0.9) {
          console.log(
            `  no real gain (${mb(sourceSize)} → ${mb(outputSize)}); keeping original`,
          );
          skipped += 1;
          continue;
        }

        console.log(`  ${mb(sourceSize)} → ${mb(outputSize)}`);

        if (DRY_RUN) {
          optimized += 1;
          savedBytes += sourceSize - outputSize;
          continue;
        }

        const fileName = `animal-models/${randomUUID()}.glb`;
        const bytes = await readFile(output);
        const { error } = await storage.storage.from(BUCKET).upload(fileName, bytes, {
          contentType: "model/gltf-binary",
          cacheControl: "31536000",
          upsert: false,
        });
        if (error) throw new Error(error.message);

        const publicUrl = storage.storage.from(BUCKET).getPublicUrl(fileName).data
          .publicUrl;

        await prisma.animal.update({
          where: { id: animal.id },
          data: { model3dUrl: publicUrl },
        });

        optimized += 1;
        savedBytes += sourceSize - outputSize;
        console.log(`  saved → ${publicUrl}`);
      } catch (error) {
        failed += 1;
        const reason = error instanceof Error ? error.message : String(error);
        console.warn(`  skipped: ${reason}`);
        if (/HTTP 40[13]|HTTP 404/.test(reason)) {
          console.warn("  the Tripo link has expired — regenerate this model in the admin console.");
        }
      } finally {
        await Promise.all([rm(input, { force: true }), rm(output, { force: true })]);
      }
    }
  } finally {
    await rm(workDir, { recursive: true, force: true });
    await prisma.$disconnect();
  }

  console.log(
    `\nDone. Optimized ${optimized}, skipped ${skipped}, failed ${failed}. ` +
      `Saved ${mb(savedBytes)}.` +
      (DRY_RUN ? " (dry run — nothing uploaded)" : ""),
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
