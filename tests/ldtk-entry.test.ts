// The entry `./ldtk`: a game that imports a project of the editor LDtk. Run `pnpm build` first.
import { rmSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { LdtkOptions } from "../src/ldtk.js";
import { LdtkGame, TYPES } from "./support/ldtk-game.js";
import type { LdtkDev } from "./support/ldtk-game.js";
import { changed, sample } from "./support/ldtk.js";

const FILE = "platformer-1.5.3.ldtk";
const WORLD = "src/levels/world.ldtk";
const OPTIONS: LdtkOptions = {
  solid: ["dirt", "stone"],
  entities: {
    Player: "hero",
    Chest: "coins",
    Door: { as: "places", name: "to" },
    Mob: { as: "enemies", path: "patrol", speed: 60 },
  },
  levels: ["Cave", "class"],
};
/** The sample, with two levels to play: `Cave`, that has the hero, and `class`, that has a place. */
const two = changed(FILE, ({ levels }) => {
  const [cave, , bottom] = levels;
  [cave.identifier, bottom.identifier] = ["Cave", "class"];
  const things = [cave, bottom].map((level) => level.layerInstances[0].entityInstances);
  const doors = things[0].filter((entity: any) => entity.__identifier === "Door");
  ["left", "right"].forEach((name, i) => {
    doors[i].fieldInstances = [{ __identifier: "to", __type: "String", __value: name }];
  });
  things[1].push({
    ...doors[0],
    fieldInstances: [{ __identifier: "to", __type: "String", __value: "gate" }],
  });
});

const games: LdtkGame[] = [];
afterEach(() => {
  for (const game of games.splice(0)) game.dispose();
});
const gameWith = (files: Readonly<Record<string, string>>): LdtkGame => {
  const game = new LdtkGame(files);
  games.push(game);
  return game;
};

describe("a game that imports a project of LDtk", () => {
  it("gets each level under its name, also one that no variable can have", async () => {
    const code = `export { Cave, class as second } from "./levels/world.ldtk";`;
    const { made } = await gameWith({ [WORLD]: two, "src/game.js": code }).run(OPTIONS);
    expect(made["Cave"]).toMatchObject({ hero: { at: [184, 196] }, coins: [[504, 276]] });
    expect(made["second"]).toMatchObject({
      hero: { at: [440, 272] },
      places: { gate: [440, 272] },
      enemies: [{ at: [312, 166], from: 184, to: 312, speed: -60 }],
    });
  });

  it("gets all of them at once with `import * as levels`", async () => {
    const code = `import * as levels from "./levels/world.ldtk"; export const names = Object.keys(levels);`;
    const { made } = await gameWith({ [WORLD]: two, "src/game.js": code }).run(OPTIONS);
    expect(made["names"]).toEqual(["Cave", "class"]);
  });

  it("holds the level it plays: no other one, and nothing of the importer", async () => {
    const code = `export { Cave } from "./levels/world.ldtk";`;
    const { code: built } = await gameWith({ [WORLD]: two, "src/game.js": code }).run(OPTIONS);
    expect(built).toContain("728");
    expect(built).not.toContain("gate");
    expect(built).not.toMatch(/intGrid|__identifier|patrol|PLATFORMER:/);
  });

  it("reads a project with a file for each level", async () => {
    const files = Object.fromEntries(
      ["", ...[0, 1, 2].map((i) => `/World_Level_${i}`)].map((name) => {
        const file = name === "" ? "SeparateLevelFiles.ldtk" : `SeparateLevelFiles${name}.ldtkl`;
        return [`src/levels/${file}`, sample(file)];
      }),
    );
    const code = `export { World_Level_1 as one } from "./levels/SeparateLevelFiles.ldtk";`;
    const game = gameWith({ ...files, "src/game.js": code });
    const error = await game.run({ entities: {}, solid: [1] }).catch((reason: unknown) => reason);
    // The sample has no entity to start at: the error names the level that its own file holds.
    expect(String(error)).toContain("World_Level_1: it has no hero");
  });
});

describe("the types of an LDtk project", () => {
  const PLAY = `import { defineWorld } from "@gwenjs/platformer-2d/world";
import * as levels from "./levels/world.ldtk";
import { Cave } from "./levels/world.ldtk";
`;
  const said = async (...codes: string[]): Promise<string[]> => {
    const game = gameWith({ [WORLD]: two, "src/game.js": "" });
    await game.run(OPTIONS);
    return game.compile(codes.map((code) => PLAY + code));
  };

  it("know the levels and their places, for a world with all of them and no cast", async () => {
    const world = (start: string, to: string, place: string): string => `
      defineWorld({ levels, start: "${start}",
        doors: [{ from: "Cave", at: Cave.places.left, to: "${to}", place: "${place}" }] });`;
    const [right, start, to, place] = await said(
      world("Cave", "class", "gate"),
      world("Cav", "class", "gate"),
      world("Cave", "clas", "gate"),
      world("Cave", "class", "gat"),
    );
    expect(right).toBe("");
    expect(start).toContain(`Did you mean '"Cave"'?`);
    expect(to).toContain(`Did you mean '"class"'?`);
    expect(place).toContain(`'"gate"'`);
  });

  it("ask for the actors that a level needs, and for no other one", async () => {
    const play = (more: string): string => `
      import { usePlatformerLevel } from "@gwenjs/platformer-2d";
      import { Block, Coin, Enemy } from "@gwenjs/platformer-2d/actors";
      import { Hero } from "@gwenjs/platformer-2d/player";
      usePlatformerLevel(Cave, { hero: Hero, block: Block, coin: Coin, ${more} });`;
    const [right, none] = await said(play("enemy: Enemy"), play(""));
    expect(right).toBe("");
    expect(none).toContain("Property 'enemy' is missing");
  });

  it("are written by the setup of the module, that `gwen prepare` runs with no Vite", async () => {
    const game = gameWith({ [WORLD]: two, "src/game.js": "" });
    let early = "";
    // Vite calls `config` after the setup of the modules, and before any other hook of their plugins.
    const reader = { name: "test:reader", config: () => void (early = game.read(TYPES)) };
    const before = process.cwd();
    try {
      process.chdir(game.folder);
      await game.run(OPTIONS, [reader]);
    } finally {
      process.chdir(before);
    }
    expect(early).toContain('declare module "*/world.ldtk"');
  });

  it("leave the backups of LDtk out", async () => {
    const backup = "src/levels/world/backups/2026-12-28/world.ldtk";
    const game = gameWith({ [WORLD]: two, [backup]: "{", "src/game.js": "" });
    await game.run(OPTIONS);
    expect(game.read(TYPES).split("declare module")).toHaveLength(2);
  });

  it("refuse two projects of the same name", async () => {
    const game = gameWith({ [WORLD]: two, "src/old/world.ldtk": two, "src/game.js": "" });
    await expect(game.run(OPTIONS)).rejects.toThrow(
      "src/levels/world.ldtk and src/old/world.ldtk have the same name: TypeScript cannot tell one from the other. Rename one.",
    );
  });
});

describe("the names that the config gives", () => {
  it("are the ones of the project for TypeScript, and so are the roles", async () => {
    const game = gameWith({ [WORLD]: two, "src/game.js": "" });
    await game.run(OPTIONS);
    const [right, entity, role, value, level] = game.compile(
      [
        `{ entities: { Mob: { as: "enemies", path: "patrol" }, Door: false }, solid: ["dirt", 3], levels: ["Cave"] }`,
        `{ entities: { Mobb: "enemies" } }`,
        `{ entities: { Mob: "enemys" } }`,
        `{ entities: {}, solid: ["dirtt"] }`,
        `{ entities: {}, levels: ["Cav"] }`,
      ].map(
        (options) =>
          `import ldtk from "@gwenjs/platformer-2d/ldtk"; export default ldtk(${options});`,
      ),
    );
    expect(right).toBe("");
    expect(entity).toContain("'Mobb' does not exist");
    expect(role).toContain(`'"enemys"'`);
    expect(value).toContain(`'"dirtt"'`);
    expect(level).toContain(`'"Cav"'`);
  });

  it("are there for an entity that the config does not say yet", async () => {
    const game = gameWith({ [WORLD]: two, "src/game.js": "" });
    await expect(game.run({ entities: { Player: "hero" } })).rejects.toThrow('"Chest": false');
    expect(game.read(".gwen/types/ldtk-names.d.ts")).toContain(
      '"Player" | "Chest" | "Mob" | "Door"',
    );
  });

  it("are each in a project of the game, or the game is not built", async () => {
    const { entities } = OPTIONS;
    const said = `gwen.config names what is not there:
- entities: "Bat" is in no project of src/. Give one of: Player, Chest, Mob, Door.
- solid: "dirtt" is in no project of src/. Give one of: 1, dirt, 3, stone, 2, ladder.
- solid: 9 is in no project of src/. Give one of: 1, dirt, 3, stone, 2, ladder.
- levels: "Cav" is in no project of src/. Give one of: Cave, Top, class, World_Level_3.`;
    const wrong: any = {
      entities: { ...entities, Bat: false },
      solid: ["dirtt", 9],
      levels: ["Cav"],
    };
    await expect(gameWith({ [WORLD]: two, "src/game.js": "" }).run(wrong)).rejects.toThrow(said);
  });
});

describe("a project that is saved while the game runs", () => {
  const servers: LdtkDev[] = [];
  afterEach(async () => {
    for (const { server } of servers.splice(0)) await server.close();
  });
  const playing = async (game: LdtkGame, options: LdtkOptions, file = WORLD): Promise<LdtkDev> => {
    const dev = await game.dev(options, file);
    servers.push(dev);
    return dev;
  };
  const edit = (change: (level: any) => void): string => {
    const project = JSON.parse(two);
    change(project.levels[0]);
    return JSON.stringify(project);
  };
  const further = edit((level) => {
    level.layerInstances[0].entityInstances[0].px[0] += 16;
  });

  it("goes to the page when a level changes, and not for a colour", async () => {
    const { load, save } = await playing(gameWith({ [WORLD]: two }), OPTIONS);
    expect(await load()).toContain('"hero":{"at":[184,196]}');
    expect(
      await save(
        WORLD,
        edit((level) => (level.__bgColor = "#123456")),
      ),
    ).toEqual([]);
    expect(await save(WORLD, further)).toEqual(["full-reload"]);
    expect(await load()).toContain('"hero":{"at":[200,196]}');
  });

  it("and is broken says why, then the same levels go to the page again", async () => {
    const { load, save } = await playing(gameWith({ [WORLD]: two }), OPTIONS);
    // The page asks for the level, and gets the mistake.
    expect(await save(WORLD, two.slice(0, 9000))).toEqual(["full-reload"]);
    await expect(load()).rejects.toThrow("src/levels/world.ldtk is not a file of LDtk");
    expect(await save(WORLD, two)).toEqual(["full-reload"]);
    expect(await load()).toContain('"hero":{"at":[184,196]}');
  });

  it("and has no more a name of the config says it, as a build does", async () => {
    const { load, save } = await playing(gameWith({ [WORLD]: two }), OPTIONS);
    expect(await save(WORLD, two.replaceAll('"dirt"', '"mud"'))).toEqual(["full-reload"]);
    await expect(load()).rejects.toThrow(
      `solid: "dirt" is in no project of src/. Give one of: 1, mud`,
    );
    expect(await save(WORLD, two)).toEqual(["full-reload"]);
  });

  it("says a mistake in another project than the one of the page", async () => {
    const other = "src/levels/other.ldtk";
    const { load, save } = await playing(gameWith({ [WORLD]: two, [other]: two }), OPTIONS);
    const message = `${other} is not a file of LDtk`;
    expect(await save(other, "{")).toEqual(["full-reload"]);
    await expect(load()).rejects.toThrow(message);
    expect(await save(WORLD, further)).toEqual(["full-reload"]);
    await expect(load()).rejects.toThrow(message);
    // The page gets the level that was saved in between.
    expect(await save(other, two)).toEqual(["full-reload"]);
    expect(await load()).toContain('"hero":{"at":[200,196]}');
    // Then a good save of the other project is nothing for the page.
    expect(await save(other, further)).toEqual([]);
  });

  it("says a mistake on a page that has no project", async () => {
    const game = gameWith({ [WORLD]: two, "src/game.js": "" });
    const { save } = await playing(game, OPTIONS, "src/game.js");
    const message = "src/levels/world.ldtk is not a file of LDtk";
    expect(await save(WORLD, "{")).toEqual([expect.stringContaining(message)]);
    expect(await save(WORLD, two)).toEqual([]);
  });

  it("is nothing for a page whose own project was deleted", async () => {
    const other = "src/levels/other.ldtk";
    const game = gameWith({ [WORLD]: two, [other]: two });
    const { save } = await playing(game, OPTIONS);
    rmSync(path.join(game.folder, WORLD));
    expect(await save(other, further)).toEqual([]);
  });

  it("goes to the page when the file of one level changes", async () => {
    const folder = "src/levels/SeparateLevelFiles";
    // This sample has no entity: its levels take the hero of the other one.
    const [things] = JSON.parse(two).levels[0].layerInstances;
    const withHero = (i: number, x: number): Record<string, string> => {
      const file = `World_Level_${i}.ldtkl`;
      const [hero] = things.entityInstances;
      const layer = { ...things, entityInstances: [{ ...hero, px: [x, 208] }] };
      const text = changed(`SeparateLevelFiles/${file}`, (level) =>
        level.layerInstances.push(layer),
      );
      return { [`${folder}/${file}`]: text };
    };
    const main = `${folder}.ldtk`;
    const project = changed("SeparateLevelFiles.ldtk", ({ defs }) => {
      defs.entities = [{ identifier: "Player" }];
    });
    const game = gameWith({
      [main]: project,
      ...withHero(0, 100),
      ...withHero(1, 200),
      ...withHero(2, 300),
    });
    // Its value 1 has no name.
    const options = { entities: { Player: "hero" }, solid: [1] } as const;
    const { load, save } = await playing(game, options, main);
    expect(await load()).toContain('"hero":{"at":[200,196]}');
    const [[file = "", text = ""] = []] = Object.entries(withHero(1, 250));
    // The same level, written in another way.
    expect(await save(file, JSON.stringify(JSON.parse(game.read(file))))).toEqual([]);
    expect(await save(file, text)).toEqual(["full-reload"]);
    expect(await load()).toContain('"hero":{"at":[250,196]}');
    expect(await save(file, "{")).toEqual(["full-reload"]);
    await expect(load()).rejects.toThrow("is not a file of LDtk");
  });

  it("gives its new names to TypeScript", async () => {
    const game = gameWith({ [WORLD]: two });
    const { save } = await playing(game, OPTIONS);
    await save(WORLD, two.replaceAll('"gate"', '"well"'));
    expect(game.read(TYPES)).toContain('"well"');
  });
});

describe("a mistake in the config", () => {
  const { entities } = OPTIONS;
  it.each([
    [
      "a role",
      { entities: { Mob: "enemys" } },
      `"modules.0.entities.Mob" expected false, or one of: hero, blocks, platforms, enemies, coins, places, received "enemys"`,
    ],
    [
      "a value of a role",
      { entities: { Mob: { as: "enemies", way: "patrol" } } },
      `"modules.0.entities.Mob.way" expected a value of "enemies": path, speed, received "patrol"`,
    ],
    [
      "a value that a role does not take",
      { entities: { Coin: { as: "coins", name: "a" } } },
      `"modules.0.entities.Coin.name" expected a value of "coins": none, received "a"`,
    ],
    [
      "a path that is a number",
      { entities: { Mob: { as: "enemies", path: 4 } } },
      `"modules.0.entities.Mob.path" expected the name of a field, received 4`,
    ],
    [
      "a speed that is no number",
      { entities: { Mob: { as: "enemies", speed: true } } },
      `"modules.0.entities.Mob.speed" expected the name of a field, or a number, received true`,
    ],
    [
      "a scale of 0",
      { entities, scale: 0 },
      `"modules.0.scale" expected a number above 0, received 0`,
    ],
    [
      "no entities",
      {},
      `"modules.0.entities" expected what each entity of LDtk is, received undefined`,
    ],
    [
      "entities that are null",
      { entities: null },
      `"modules.0.entities" expected what each entity of LDtk is, received null`,
    ],
    [
      "entities that are no object",
      { entities: true },
      `"modules.0.entities" expected what each entity of LDtk is, received true`,
    ],
    [
      "a role that is null",
      { entities: { Mob: null } },
      `"modules.0.entities.Mob" expected false, or one of: hero, blocks, platforms, enemies, coins, places, received null`,
    ],
    [
      "one value that is solid, with no list",
      { entities, solid: 1 },
      `"modules.0.solid" expected a list of names or numbers, received 1`,
    ],
    [
      "a solid value that is no name and no number",
      { entities, solid: ["dirt", 1, true] },
      `"modules.0.solid" expected a list of names or numbers`,
    ],
    [
      "one level, with no list",
      { entities, levels: "Cave" },
      `"modules.0.levels" expected a list of names, received "Cave"`,
    ],
    [
      "a level that is a number",
      { entities, levels: ["Cave", 3] },
      `"modules.0.levels" expected a list of names`,
    ],
    [
      "an option",
      { entities, solids: ["dirt"] },
      `"modules.0.solids" expected one of: entities, solid, scale, levels`,
    ],
  ])("gives its path and its fix: %s", async (_name, options: any, message) => {
    await expect(gameWith({ "src/game.js": "" }).run(options)).rejects.toThrow(message);
  });
});
