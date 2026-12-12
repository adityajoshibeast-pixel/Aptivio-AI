import { createHash, randomUUID } from "node:crypto";
import { open, readFile, unlink, type FileHandle } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runOpportunityIngestion, summarizeIngestionReport } from "../src/lib/opportunities/ingestion";

async function removeOwnedLock(lockPath: string, token: string): Promise<void> {
  const contents = await readFile(lockPath, "utf8");
  if (contents.split("\n", 1)[0] !== token) {
    throw new Error("The local ingestion lock changed ownership; inspect it before cleanup.");
  }
  await unlink(lockPath);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--apply" && arg !== "--dry-run") ||
    (args.includes("--apply") && args.includes("--dry-run"))) {
    throw new Error("Usage: npm run opportunities:ingest -- [--dry-run | --apply]");
  }

  const dryRun = !args.includes("--apply");
  if (!dryRun && process.env.OPPORTUNITY_INGESTION_WRITE_ENABLED !== "true") {
    throw new Error("Write execution is disabled. Set OPPORTUNITY_INGESTION_WRITE_ENABLED=true explicitly.");
  }

  const workspaceId = createHash("sha256").update(process.cwd()).digest("hex").slice(0, 20);
  const lockPath = join(tmpdir(), `aptivio-opportunity-ingestion-${workspaceId}.lock`);
  const lockToken = randomUUID();
  let lockHandle: FileHandle | undefined;
  try {
    lockHandle = await open(lockPath, "wx", 0o600);
    await lockHandle.writeFile(`${lockToken}\n${process.pid}\n${new Date().toISOString()}\n`, "utf8");
  } catch (error) {
    if (lockHandle) {
      await lockHandle.close();
      try {
        await removeOwnedLock(lockPath, lockToken);
      } catch {
        throw new Error("Could not clean up the incomplete ingestion lock; inspect the lock file manually.");
      }
    }
    if (typeof error === "object" && error !== null && "code" in error && error.code === "EEXIST") {
      throw new Error("Another worker process holds the local ingestion lock.");
    }
    throw new Error("Could not acquire the local ingestion lock.");
  }

  try {
    const report = await runOpportunityIngestion({ dryRun });
    console.log(summarizeIngestionReport(report));
    if (report.locked || report.providers.some((provider) =>
      provider.status === "failed" || provider.status === "partial"
    )) {
      process.exitCode = 1;
    }
  } finally {
    await lockHandle.close();
    await removeOwnedLock(lockPath, lockToken);
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error && (
    error.message.startsWith("Usage:") ||
    error.message.startsWith("Write execution is disabled.") ||
    error.message.startsWith("Another worker process")
  ) ? error.message : "Opportunity ingestion failed; internal details were redacted.";
  console.error(message);
  process.exitCode = 1;
});
