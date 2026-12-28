import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const root = path.resolve(import.meta.dirname, "../..");
// Outside the repository: there, a missing package is really missing. The workers read the variable.
// 90 MB with its packages: the process that made it removes it, even when the game does not build.
const inWorker = process.env["TEST_WORKER_INDEX"] !== undefined;
const made = inWorker ? undefined : mkdtempSync(path.join(tmpdir(), "own-keys-"));
if (made !== undefined) process.once("exit", () => rmSync(made, { recursive: true, force: true }));
const game = (process.env["E2E_GAME"] = made ?? process.env["E2E_GAME"] ?? "");

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.pw.ts",
  outputDir: path.join(root, "test-results"),
  retries: 0,
  workers: 1,
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://127.0.0.1:4195",
    trace: "retain-on-failure",
  },
  webServer: {
    command: `node scripts/e2e-game.mjs own-keys ${game} 4195`,
    cwd: root,
    url: "http://127.0.0.1:4195/",
    timeout: 120_000,
    reuseExistingServer: false,
    stdout: "pipe",
  },
});
