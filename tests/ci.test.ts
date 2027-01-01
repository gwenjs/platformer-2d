/** The CI plays the browser tests in several jobs: none of the games may be left out. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { root } from "./support/repo.js";

const workflow = readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8");
const [, matrix = ""] = /^ +part: \[(.+)\]$/m.exec(workflow) ?? [];

// The config reads the variables when it loads. In a worker, it makes no folder for the games.
beforeEach(() => vi.stubEnv("TEST_WORKER_INDEX", "0"));
afterEach(() => vi.unstubAllEnvs());

/** The games of a part, as Playwright gets them: with their tests, and with their server. */
async function gamesOf(part?: string) {
  vi.stubEnv("E2E_PART", part);
  vi.resetModules();
  const { default: config } = await import("./e2e/playwright.config.js");
  const names = (config.projects ?? []).map(({ name }) => name);
  expect([config.webServer].flat()).toHaveLength(names.length);
  return names;
}

describe("the jobs of the CI", () => {
  it("play each game once, all together", async () => {
    const all = await gamesOf();
    expect(all).toContain("cave.dev");
    const parts = matrix.split(", ").filter((name) => name !== "checks");
    const played: typeof all = [];
    for (const part of parts) played.push(...(await gamesOf(part.replace("browser ", ""))));
    expect(played.sort()).toEqual(all.sort());
  });

  it.each(["0/3", "4/3", "1.5/3", "1/1.5", "1/3/9", "3", "browser 1/3", ""])(
    "stop at a part with no game: %j",
    async (part) => {
      await expect(gamesOf(part)).rejects.toThrow(`E2E_PART is "${part}", and it has no game.`);
    },
  );

  it("compare the contract of the kit with its registry entry, once, after the tests", () => {
    const steps = workflow.split(/^ {6}- /m);
    const found = steps.filter((step) => step.includes("registry-entry.mjs"));
    expect(found).toHaveLength(1);
    expect(steps.indexOf(found[0] ?? "")).toBeGreaterThan(
      steps.findIndex((step) => step.includes("registry.mjs")),
    );
    // Also when a test failed: the author gets both results.
    expect(found[0]).toContain("if: ${{ !cancelled() && matrix.part == 'checks' }}\n");
    expect(found[0]).toContain("run: node .gwen-stack/scripts/stack/registry-entry.mjs\n");
  });
});
