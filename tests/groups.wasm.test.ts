import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { touching } from "./support/groups.js";
import { root } from "./support/repo.js";
import { closeWorlds } from "./support/world.js";

afterEach(closeWorlds);

describe("Groups", () => {
  it("are hero, enemy, ground, pickup, prop and ladder, and each pair touches or not", async () => {
    expect(await touching()).toEqual({
      hero: ["enemy", "ground", "pickup", "prop"],
      enemy: ["hero", "ground", "prop"],
      ground: ["hero", "enemy", "prop"],
      pickup: ["hero"],
      prop: ["hero", "enemy", "ground", "prop"],
      ladder: [],
    });
  });

  it.each(["README.md", "docs/guide/getting-started.md", "docs/fr/guide/getting-started.md"])(
    "%s says what each group touches",
    async (page) => {
      const cells = (cell = ""): string[] =>
        [...cell.matchAll(/`(\w+)`/g)].map(([, name = ""]) => name);
      const rows = readFileSync(path.join(root, page), "utf8")
        .split("\n")
        .filter((line) => /^\| `\w+` \|/.test(line))
        .map((line) => line.split("|").slice(1, -1))
        .map((row) => [cells(row[0])[0], cells(row.at(-1))]);
      expect(Object.fromEntries(rows)).toEqual(await touching());
    },
  );
});
