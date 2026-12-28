import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const root = path.resolve(import.meta.dirname, "../..");
// Each `<game>.pw.ts` plays the game of the same name in fixtures/: a new file runs with no line here.
const GAMES = readdirSync(import.meta.dirname)
  .filter((file) => file.endsWith(".pw.ts"))
  .sort()
  .map((file, i) => ({ name: file.slice(0, -".pw.ts".length), port: 4195 + i }));
// Outside the repository: there, a missing package is really missing. The workers read the variable.
// 90 MB a game with its packages: the process that made them removes them, even when one does not build.
const inWorker = process.env["TEST_WORKER_INDEX"] !== undefined;
const made = inWorker ? undefined : mkdtempSync(path.join(tmpdir(), "platformer-games-"));
if (made !== undefined) process.once("exit", () => rmSync(made, { recursive: true, force: true }));
const games = (process.env["E2E_GAMES"] = made ?? process.env["E2E_GAMES"] ?? "");

export default defineConfig({
  testDir: ".",
  outputDir: path.join(root, "test-results"),
  retries: 0,
  workers: 1,
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    trace: "retain-on-failure",
  },
  projects: GAMES.map(({ name, port }) => ({
    name,
    testMatch: `${name}.pw.ts`,
    use: { baseURL: `http://127.0.0.1:${port}` },
  })),
  webServer: GAMES.map(({ name, port }) => ({
    command: `node scripts/e2e-game.mjs ${name} ${path.join(games, name)} ${port}`,
    cwd: root,
    url: `http://127.0.0.1:${port}/`,
    timeout: 120_000,
    reuseExistingServer: false,
    stdout: "pipe",
  })),
});
