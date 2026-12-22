import { execSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

async function main() {
  if (process.env.VERCEL !== "1") {
    return;
  }

  if (!process.env.DATABASE_URL) {
    console.log("[vercel-migrate] DATABASE_URL not set; skipping migrations.");
    return;
  }

  console.log("[vercel-migrate] Applying Prisma migrations...");
  execSync("npx prisma migrate deploy", { stdio: "inherit" });

  // Run initial seed only when the database has no users yet.
  const prisma = new PrismaClient();
  try {
    const userCount = await prisma.user.count();
    if (userCount === 0) {
      console.log("[vercel-migrate] Empty database detected; running initial seed...");
      execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
    } else {
      console.log(`[vercel-migrate] Database already initialized (${userCount} users); skipping seed.`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("[vercel-migrate] Failed:", err);
  process.exit(1);
});
