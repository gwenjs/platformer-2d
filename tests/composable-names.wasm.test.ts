// The name that an error says: the one that the author of the game wrote.
import { defineActor, useActor } from "#gwen/actor";
import { defineScene, onEnter } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { GwenContextError } from "@gwenjs/kit";
import { afterEach, describe, expect, it } from "vitest";
import manifest from "../package.json" with { type: "json" };
import { createPlatformerMotion, usePlatformerMovement } from "../src/index.js";
import { defineWorld } from "../src/world.js";
import { recorder } from "./support/level.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

/** Every `use*` that the package exports, read from its entries: a new one is here too. */
const composables = new Map<string, (...given: unknown[]) => unknown>();
for (const entry of Object.keys(manifest.exports)) {
  if (entry === "./package.json") continue;
  const file = entry === "." ? "index" : entry.slice(2);
  const all: Record<string, unknown> = await import(`../src/${file}.ts`);
  for (const [name, value] of Object.entries(all))
    if (/^use[A-Z]/.test(name) && typeof value === "function")
      composables.set(name, (...given) => Reflect.apply(value, undefined, given));
}

/** What a scene may call. All the others are for the factory of an actor. */
const FOR_SCENES = [
  "useFallLimit",
  "usePlatformerLevel",
  "usePlatformerLooks",
  "useScore",
  "useWorldLevel",
];
/** What any code with an engine may call. */
const ANYWHERE = ["usePlatformerSounds", "usePlayerIntent"];
const FOR_ACTORS = [...composables.keys()].filter(
  (name) => !FOR_SCENES.includes(name) && !ANYWHERE.includes(name),
);

/** Calls it with a hero that moves, or a level that can start: only the place of the call is wrong. */
function failureOf(name: string): unknown {
  const level = { hero: { at: [0, 0] }, blocks: [] };
  const world = defineWorld({ start: "cave", levels: { cave: level }, doors: [] });
  const cast = {
    hero: recorder("hero").actor,
    block: recorder("block").actor,
    door: recorder("door").actor,
  };
  const given: Record<string, unknown[]> = {
    usePlatformerLevel: [level, cast],
    useWorldLevel: [world, { params: undefined }, cast],
  };
  const moving = { ...createPlatformerMotion(), bounds: { x: 0, y: 0, width: 9, height: 9 } };
  try {
    composables.get(name)?.(...(given[name] ?? [moving, {}]));
  } catch (error) {
    return error;
  }
  return undefined;
}

function expectOwnName(failure: unknown, name: string): void {
  expect(String(failure)).toContain(`[${name}()] Called outside define`);
  expect(String(failure)).not.toMatch(/useSelf\(\)|useEntityId\(\)/);
  expect(failure).toBeInstanceOf(GwenContextError);
}

/** What `call` gives in a scene: in its factory, in its `onEnter`, or in the factory of its actor. */
async function inScene<Result>(
  call: () => Result,
  place: "factory" | "onEnter" | "actor" = "factory",
): Promise<Result | undefined> {
  const { engine } = await openWorld();
  let result: Result | undefined;
  const run = (): void => {
    result = call();
  };
  const probe = defineActor("probe", run);
  const scene = defineScene("Level", () => {
    if (place === "factory") return run();
    const actor = useActor(probe);
    onEnter(place === "actor" ? () => void actor.spawn() : run);
  });
  await startScenes(engine, (registry) => registry.register(scene), "Level");
  return result;
}

describe("the error of a composable of the kit names it", () => {
  it("the lists of this file hold exported names only", () => {
    expect([...composables.keys()]).toEqual(expect.arrayContaining([...FOR_SCENES, ...ANYWHERE]));
  });

  it.each(FOR_ACTORS)("%s, called in a scene", async (name) => {
    expectOwnName(await inScene(() => failureOf(name)), name);
  });

  it.each(FOR_SCENES)("%s, called outside a scene", async (name) => {
    const { engine } = await openWorld();
    expectOwnName(
      engine.run(() => failureOf(name)),
      name,
    );
  });

  // The score may start late.
  it.each(FOR_SCENES.filter((name) => name !== "useScore"))(
    "%s, called in the onEnter of a scene",
    async (name) => {
      expectOwnName(await inScene(() => failureOf(name), "onEnter"), name);
    },
  );

  // An actor may count the points, and stop the fall of a hero.
  it.each(FOR_SCENES.filter((name) => name !== "useScore" && name !== "useFallLimit"))(
    "%s, called in an actor of a scene",
    async (name) => {
      expectOwnName(await inScene(() => failureOf(name), "actor"), name);
    },
  );

  it.each([...composables.keys()])("%s, called with no engine", (name) => {
    expectOwnName(failureOf(name), name);
  });

  it("usePlatformerMovement() called in a scene gives an error that says usePlatformerMovement()", async () => {
    const failure = await inScene(() => {
      try {
        return usePlatformerMovement({
          intent: () => ({ x: 0, jumpPressed: false, jumpHeld: false }),
        });
      } catch (error) {
        return error;
      }
    });
    expectOwnName(failure, "usePlatformerMovement");
  });
});
