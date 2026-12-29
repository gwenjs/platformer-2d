import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { touching } from "./support/groups.js";
import { root } from "./support/repo.js";
import { tableOf } from "./support/table.js";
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

  it.each([
    ["README.md", "Group"],
    ["docs/guide/getting-started.md", "Group"],
    ["docs/fr/guide/getting-started.md", "Groupe"],
  ])("%s says what each group touches", async (page, title) => {
    const names = (cell = ""): string[] =>
      [...cell.matchAll(/`(\w+)`/g)].map(([, name = ""]) => name);
    const rows = tableOf(readFileSync(path.join(root, page), "utf8"), title);
    const touches = rows.map((row) => [names(row[0])[0], names(row.at(-1))]);
    expect(Object.fromEntries(touches)).toEqual(await touching());
  });
});
