// A project that the editor LDtk wrote, read with no kit. The files are real ones.
import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readProject, VERSIONS } from "../src/ldtk/project.js";
import { changed, noFile, sample } from "./support/ldtk.js";
import { root } from "./support/repo.js";

/** The versions of the editor that wrote a sample. */
const TRIED = readdirSync(path.join(root, "tests/fixtures/ldtk"))
  .flatMap((file) => /^platformer-(.+)\.ldtk\.gz$/.exec(file)?.[1] ?? [])
  .sort();

const FILE = "platformer-1.5.3.ldtk";
const read = (text: string) => readProject("world.ldtk", text, noFile);

describe("a project of LDtk", () => {
  it.each(TRIED)("of the version %s gives its levels", (version) => {
    const { levels, entities } = read(sample(`platformer-${version}.ldtk`));
    expect(entities).toEqual(["Player", "Chest", "Mob", "Door"]);
    expect(levels.map(({ name }) => name)).toEqual(
      ["Your_typical_2D_platformer", "Top", "Bottom", "World_Level_3"].slice(0, levels.length),
    );
    expect(levels.length).toBeGreaterThan(2);
    const [first] = levels;
    // Drawn at [184, 208] by the middle of its feet, 24 by 24.
    expect(first?.entities.find(({ name }) => name === "Player")).toMatchObject({
      at: [184, 208],
      centre: [184, 196],
      w: 24,
      h: 24,
    });
    const mob = first?.entities.find(({ name }) => name === "Mob");
    expect(mob).toMatchObject({ centre: [328, 150], cell: [20, 9], grid: 16 });
    expect(mob?.fields.get("patrol")).toMatchObject({ type: "Array<Point>", cells: [[32, 9]] });
    expect(mob?.fields.get("loot")).toMatchObject({ value: ["Meat"], cells: [] });
    const [layer, ...others] = first?.layers ?? [];
    expect(others).toEqual([]);
    expect(layer).toMatchObject({ at: [0, 0], grid: 16, columns: 53 });
    expect(layer?.values.length).toBe(53 * 21);
    expect(Object.fromEntries(layer?.names ?? [])).toEqual({ 1: "dirt", 2: "ladder", 3: "stone" });
  });

  it("with a file for each level opens them, by their path from the project", () => {
    const opened: string[] = [];
    const { levels } = readProject("world.ldtk", sample("SeparateLevelFiles.ldtk"), (file) => {
      opened.push(file);
      return sample(file);
    });
    expect(opened).toEqual([0, 1, 2].map((i) => `SeparateLevelFiles/World_Level_${i}.ldtkl`));
    expect(levels.map(({ name }) => name)).toEqual([0, 1, 2].map((i) => `World_Level_${i}`));
    const walls = levels.map(({ layers }) => layers[0]?.values.filter((cell) => cell === 1).length);
    expect(walls).toEqual([18, 20, 13]);
  });

  it("says its values by number, and by name when they have one", () => {
    const { values } = read(
      changed(FILE, ({ defs }) => {
        const layer = defs.layers.find((one: any) => one.intGridValues.length > 0);
        layer.intGridValues[1].identifier = null;
      }),
    );
    expect(new Set(values)).toEqual(new Set([1, "dirt", 2, "ladder", 3]));
  });

  it("with a layer that is moved moves what is in it", () => {
    const { levels } = read(
      changed(FILE, ({ levels: [level] }) => {
        for (const layer of level.layerInstances)
          [layer.__pxTotalOffsetX, layer.__pxTotalOffsetY] = [8, -4];
      }),
    );
    expect(levels[0]?.layers[0]?.at).toEqual([8, -4]);
    expect(levels[0]?.entities.find(({ name }) => name === "Player")).toMatchObject({
      at: [192, 204],
      centre: [192, 192],
    });
  });

  it("with a point that is not placed yet has one cell less", () => {
    const { levels } = read(
      changed(FILE, ({ levels: [level] }) => {
        const mob = level.layerInstances[0].entityInstances[2];
        mob.fieldInstances[1].__value.unshift(null);
      }),
    );
    const mob = levels[0]?.entities.find(({ name }) => name === "Mob");
    expect(mob?.fields.get("patrol")?.cells).toEqual([[32, 9]]);
  });
});

describe("the version of the format", () => {
  const withVersion = (version: unknown) =>
    changed(FILE, (project) => (project.jsonVersion = version));

  it("is known when a sample of it is here, and only then", () => {
    expect(TRIED.map((version) => version.replace(/\.\d+$/, ""))).toEqual(VERSIONS);
  });

  it.each(VERSIONS.flatMap((version) => [`${version}.0`, `${version}.99`]))(
    "%s is read",
    (version) => {
      expect(read(withVersion(version)).levels).toHaveLength(4);
    },
  );

  it.each(["1.6.0", "1.10.0", "2.0.0", "1", ""])("%j is refused: nobody tried it", (version) => {
    expect(() => read(withVersion(version))).toThrow(
      `The project has the format ${version} of LDtk. The formats 1.0 to 1.5 are known. Ask for this version: https://github.com/gwenjs/platformer-2d/issues`,
    );
  });

  it("0.9.3 is refused: a newer LDtk writes it again", () => {
    expect(() => read(withVersion("0.9.3"))).toThrow(
      "The project has the format 0.9.3 of LDtk. The formats 1.0 to 1.5 are known. Open the project in a newer LDtk and save it.",
    );
  });

  it.each([undefined, 1.5])("%s is not one: the file is not a project", (version) => {
    expect(() => read(withVersion(version))).toThrow(
      "world.ldtk is not a project of LDtk: it has no jsonVersion.",
    );
  });
});

describe("a file that is not a project", () => {
  it("that is cut says its name", () => {
    expect(() => read(sample(FILE).slice(0, 2000))).toThrow(/^world\.ldtk is not a file of LDtk: /);
  });

  it("of a level that is cut says the name of this one", () => {
    const text = sample("SeparateLevelFiles.ldtk");
    expect(() => readProject("world.ldtk", text, () => "{")).toThrow(
      /^SeparateLevelFiles\/World_Level_0\.ldtkl is not a file of LDtk: /,
    );
  });

  it.each([
    ["null", "world.ldtk is not an object."],
    ['{"jsonVersion":"1.5.3","worlds":3}', "world.ldtk: worlds is not a list."],
  ])("%s says what is wrong", (text, message) => {
    expect(() => read(text)).toThrow(message);
  });

  it.each([
    ["px", [184], "[x, y]"],
    ["px", ["a", 2], "a list of numbers"],
    ["width", null, "a number"],
    ["__identifier", 4, "a text"],
  ])("that was changed by hand says where: %s", (key, value, wanted) => {
    const text = changed(FILE, ({ levels: [level] }) => {
      level.layerInstances[0].entityInstances[0][key] = value;
    });
    expect(() => read(text)).toThrow(
      `world.ldtk: levels.0: layerInstances.0: entityInstances.0: ${key} is not ${wanted}. Open the project in LDtk and save it.`,
    );
  });

  it.each([
    ["no width", 0, 21],
    ["sizes below 0", -53, -21],
    ["a width that is not a whole number", 1.5, 742],
    ["a height that is not a whole number", 2, 556.5],
    ["another width", 52, 21],
  ])("with a layer of %s says so", (_name, columns, rows) => {
    const text = changed(FILE, ({ levels: [level] }) => {
      Object.assign(level.layerInstances[2], { __cWid: columns, __cHei: rows });
    });
    expect(() => read(text)).toThrow(
      `world.ldtk: levels.0: layerInstances.2: intGridCsv is not a list of ${columns} by ${rows} cells. Open the project in LDtk and save it.`,
    );
  });
});

describe("a project with the option Multi-worlds", () => {
  const withWorlds = (count: number) =>
    changed(FILE, (project) => {
      const { levels } = project;
      project.levels = [];
      project.worlds = Array.from({ length: count }, (_, i) => ({
        identifier: `World${i}`,
        levels,
      }));
    });

  it("and one world is read", () => {
    expect(read(withWorlds(1)).levels.map(({ name }) => name)).toEqual(
      read(sample(FILE)).levels.map(({ name }) => name),
    );
  });

  it("and two worlds is refused", () => {
    expect(() => read(withWorlds(2))).toThrow(
      "world.ldtk has 2 worlds. Save each world in a project of its own",
    );
  });
});
