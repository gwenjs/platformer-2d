// The entry `./module`: the kit in one line of `gwen.config.ts`. Run `pnpm build` first.
import type { GwenApp } from "@gwenjs/app/resolve";
import { Keys } from "@gwenjs/input";
import { moduleValueName } from "@gwenjs/kit/module";
import { describe, expect, it } from "vitest";
import manifest from "../package.json" with { type: "json" };
import { createPlatformerContext } from "../src/controls.js";
import platformer from "../src/module.js";
import { checkOptions } from "../src/options.js";
import { KIT_SETTINGS } from "../src/settings.js";
import { appOf, optionsOf } from "./support/one-line.js";

/** The plugins of a game, whatever their order in its config. */
const pluginsOf = (app: GwenApp) =>
  [...app.pluginDeclarations].sort((a, b) =>
    `${a.src}${a.export}`.localeCompare(`${b.src}${b.export}`),
  );
const has = (app: GwenApp, name: string) => app.modules.some((each) => each.name === name);
const errorOf = (config: string) =>
  appOf(config).then(
    () => "no error",
    (error: unknown) => String(error),
  );

describe("`modules: [platformer()]`", () => {
  it("is the game of the four modules listed by hand", async () => {
    const one = await appOf("{ modules: [platformer()] }");
    const long = await appOf(`{ modules: [
      physics2d({ gravity: { y: 1500 } }),
      camera2d(),
      rendererHtml(),
      input({ contexts: { "platformer:controls": createPlatformerContext() } }),
    ] }`);
    expect(pluginsOf(one)).toEqual(pluginsOf(long));
    expect(one.contractLinks).toEqual(long.contractLinks);
  });

  it("gives the settings to the heroes, and the gravity to physics2d too", async () => {
    const app = await appOf("{ modules: [platformer({ gravity: 500, run: 300, jump: 600 })] }");
    // 600 is the jump of the kit: the game does not hold it twice.
    expect(optionsOf(app, "PlatformerPlugin")).toEqual({ gravity: 500, run: 300 });
    expect(optionsOf(app, "Physics2DPlugin")?.["gravity"]).toEqual({ y: 500 });
  });

  it("gives the keys to the hero", async () => {
    const app = await appOf('{ modules: [platformer({ controls: { jump: ["KeyW"] } })] }');
    const context = createPlatformerContext({ jump: ["KeyW"] });
    expect(optionsOf(app, "InputPlugin")?.["contexts"]).toEqual({ "platformer:controls": context });
  });
});

describe("the slots of `platformer()`", () => {
  it("`physics2d` takes options: the crates have their own gravity", async () => {
    const app = await appOf(
      "{ modules: [platformer({ gravity: 900, modules: { physics2d: { gravity: { y: 490 } } } })] }",
    );
    expect(optionsOf(app, "Physics2DPlugin")?.["gravity"]).toEqual({ y: 490 });
    expect(optionsOf(app, "PlatformerPlugin")).toEqual({ gravity: 900 });
  });

  it("`input`, `camera` and `renderer` are turned off, with their packages not installed", async () => {
    const off = "{ input: false, camera: false, renderer: false }";
    const app = await appOf(`{ modules: [platformer({ modules: ${off} })] }`, []);
    const names = ["physics2d", "platformer-2d", "input", "camera2d", "renderer-html"];
    expect(names.map((name) => has(app, `@gwenjs/${name}`))).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
  });

  it("`renderer` takes another renderer, with renderer-html not installed", async () => {
    const app = await appOf("{ modules: [platformer({ modules: { renderer: three() } })] }", [
      "camera2d",
      "input",
    ]);
    expect(app.contractLinks.get("visual")).toBe("/three.ts");
  });

  it("`renderer` takes another renderer, with renderer-html listed for the score", async () => {
    const app = await appOf(`{
      modules: [platformer({ modules: { renderer: three() } }), rendererHtml()],
      contracts: { visual: "three" },
    }`);
    expect(app.contractLinks.get("visual")).toBe("/three.ts");
    expect(app.contractLinks.get("hud")).toBe("@gwenjs/renderer-html/hud");
  });
});

describe("the slots that a game can turn off", () => {
  it("say the package that they load, and a game may not have it", async () => {
    const slots = await platformer.modules?.({ ...KIT_SETTINGS, controls: {} });
    const optional = Object.entries(slots ?? {}).flatMap(([name, slot]) =>
      slot && "kind" in slot && slot.kind === "gwen:optional-slot" ? [{ name, slot }] : [],
    );
    expect(optional.map(({ name }) => name)).toEqual(["camera", "input", "renderer"]);
    const peers = new Map(Object.entries(manifest.peerDependenciesMeta));
    for (const { name, slot } of optional) {
      expect(slot.package, name).toBe(moduleValueName(await slot.load()));
      expect(peers.get(slot.package), name).toEqual({ optional: true });
    }
  });
});

describe("a game that lists `input()` too", () => {
  it("keeps the keys of the kit, beside its own", async () => {
    const app = await appOf("{ modules: [platformer(), input({ contexts: { fire } })] }");
    expect(optionsOf(app, "InputPlugin")?.["contexts"]).toMatchObject({
      "platformer:controls": createPlatformerContext(),
      fire: { name: "fire", priority: 1 },
    });
  });
});

describe("a wrong option", () => {
  it("is not a key that `@gwenjs/input` knows", () => {
    const keys = Object.values(Keys);
    expect(keys.length).toBeGreaterThan(90);
    expect(checkOptions({ controls: { jump: keys } })).toEqual([]);
  });

  it.each([
    ['{ gravity: "high" }', '"modules.0.gravity" expected a finite number, received "high"'],
    ["{ gravty: 900 }", '"modules.0.gravty" expected one of run, jump, gravity'],
    ["{ controls: [] }", '"modules.0.controls" expected an object'],
    ['{ controls: { jump: "KeyW" } }', '"modules.0.controls.jump" expected a list of codes'],
    ["{ controls: { left: 4 } }", '"modules.0.controls.left" expected the code of a key'],
    ['{ controls: { left: "Q" } }', '"modules.0.controls.left" expected the code of a key'],
    ['{ controls: { jump: ["Space "] } }', '"modules.0.controls.jump" expected a list of codes'],
    ['{ controls: { fire: "KeyF" } }', '"modules.0.controls.fire" expected one of left, right'],
    ["{ modules: { inputs: false } }", '"physics2d", "camera", "input", "renderer"'],
    ["{ modules: { physics2d: false } }", "the slot is not optional"],
  ])("platformer(%s) stops the build, with its path", async (options, message) => {
    const error = await errorOf(`{ modules: [platformer(${options})] }`);
    expect(error).toContain(message);
    expect(error.match(/ expected /g)).toHaveLength(1);
  });
});
