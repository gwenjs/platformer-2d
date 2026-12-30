import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const root = path.resolve(import.meta.dirname, "../..");
// Each `<game>.pw.ts` directly in this folder plays the game of the same name in fixtures/, built.
// `template.pw.ts` plays the one of template/, and `template.tutorial.pw.ts` as the tutorial changes it.
// `<game>.dev.pw.ts` plays it on the dev server, and `<game>.tuned.pw.ts` with its `gwen.tuned.config.ts`.
// `<game>.pw.ts` plays it again with its `gwen.three.config.ts`, with its folder `canvas/`, with its folder
// `plugins/`, built and on the dev server, and once for each folder of `steps/`, when it has them. The games of EJECTED are played again
// with the ready actors that `gwen eject` copies. The name of the project says which one it is: few tests
// need it.
const EJECTED: Readonly<Record<string, readonly string[]>> = {
  cave: ["eject"],
  "two-levels": ["eject", "eject dev"],
};
const ALL = readdirSync(import.meta.dirname)
  .filter((file) => file.endsWith(".pw.ts"))
  .sort()
  .flatMap((file) => {
    const [game = "", only] = file.slice(0, -".pw.ts".length).split(".");
    const has = (name: string) => existsSync(path.join(root, "fixtures", game, name));
    const modes = only === undefined ? [""] : [only];
    if (only === undefined && has("gwen.three.config.ts")) modes.push("three");
    if (only === undefined && has("canvas")) modes.push("canvas");
    if (only === undefined && has("plugins")) modes.push("plugins", "plugins dev");
    if (only === undefined && has("steps"))
      modes.push(
        ...readdirSync(path.join(root, "fixtures", game, "steps")).map((_, i) => `${i + 1}`),
      );
    if (only === undefined) modes.push(...(EJECTED[game] ?? []));
    return modes.map((mode) => ({
      file,
      game,
      mode,
      name: `${game} ${mode}`.trim().replaceAll(" ", "."),
    }));
  })
  .map((play, i) => ({ ...play, port: 4195 + i }));
// The CI plays the games in several jobs. With `E2E_PART=2/3`, this run has the second game of each three.
const PART = process.env["E2E_PART"] ?? "1/1";
const [, part = NaN, parts = NaN] = (/^(\d+)\/(\d+)$/.exec(PART) ?? []).map(Number);
const GAMES = ALL.filter((_, i) => i % parts === part - 1);
// With no project, Playwright would play each file with no game.
if (GAMES.length === 0) throw new Error(`E2E_PART is "${PART}", and it has no game.`);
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
  projects: GAMES.map(({ name, file, port }) => ({
    name,
    testMatch: file,
    use: { baseURL: `http://localhost:${port}` },
  })),
  webServer: GAMES.map(({ name, game, mode, port }) => ({
    command: `node scripts/e2e-game.mjs ${game} ${path.join(games, name)} ${port} ${mode}`,
    cwd: root,
    url: `http://localhost:${port}/`,
    timeout: 120_000,
    reuseExistingServer: false,
    stdout: "pipe",
  })),
});
