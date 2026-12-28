// A project that the editor LDtk wrote, read with no kit. The files are real ones.
import { describe, expect, it } from "vitest";
import { readProject, VERSIONS } from "../src/ldtk/project.js";
import { changed, noFile, sample } from "./support/ldtk.js";

const FILE = "platformer-1.5.3.ldtk";
const read = (text: string) => readProject("world.ldtk", text, noFile);

describe("a project of LDtk", () => {
  it.each(["1.0.0", "1.5.3"])("of the version %s gives its levels", (version) => {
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

  it("with a layer that is moved moves what is in it", () => {
    const { levels } = read(
      changed(FILE, ({ levels: [level] }) => {
        for (const layer of level.layerInstances)
          [layer.__pxTotalOffsetX, layer.__pxTotalOffsetY] = [8, -4];
      }),
    );
    expect(levels[0]?.layers[0]?.at).toEqual([8, -4]);
    expect(levels[0]?.entities.find(({ name }) => name === "Player")?.centre).toEqual([192, 192]);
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

  it("with several worlds is refused", () => {
    const text = changed(FILE, (project) => {
      project.worlds = [{ identifier: "World", levels: project.levels }];
      project.levels = [];
    });
    expect(() => read(text)).toThrow(
      "world.ldtk has several worlds. Save each world in a project of its own",
    );
  });
});
