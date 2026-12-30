// The options of `platformer()` in a game: the real config, then the real WASM of physics2d.
import { useBoxCollider, useDynamicBody } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it } from "vitest";
import { Groups, PlatformerPlugin } from "../src/index.js";
import { spawnHero } from "./support/hero.js";
import { entryOf, optionsOf } from "./support/one-line.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

/** What a game with this line does: how high its hero jumps, and how far a crate falls in half a second. */
async function play(line: string) {
  const game = await entryOf(`{ modules: [${line}] }`);
  const world = await openWorld(60, 64, optionsOf(game, "Physics2DPlugin"));
  const settings = optionsOf(game, "PlatformerPlugin");
  if (settings) await world.engine.use(PlatformerPlugin(settings));
  await world.block({ x: 0, y: 320, w: 400, h: 40, group: Groups.ground });
  const hero = await spawnHero(world, 0, 279);
  await world.advance(5);
  const crate = await world.spawn(1000, 0, () => {
    useDynamicBody();
    useBoxCollider({ w: 40, h: 40, group: Groups.prop });
  });
  const from = world.at(hero.id).y;
  let top = from;
  hero.hold.jump = true;
  await world.advance(30);
  const fall = world.at(crate).y;
  for (let i = 0; i < 150; i += 1) {
    top = Math.min(top, world.at(hero.id).y);
    await world.advance(1);
  }
  return { jump: from - top, fall };
}

describe("the gravity of `platformer()`", () => {
  it("changes the jump of the hero and the fall of a crate", async () => {
    const [kit, moon] = [await play("platformer()"), await play("platformer({ gravity: 500 })")];
    expect(kit.fall / moon.fall).toBeCloseTo(3, 1);
    expect(moon.jump / kit.jump).toBeCloseTo(3, 0);
    // Half a second at 1500: 187 units, and the steps add some.
    expect(kit.fall).toBeGreaterThan(180);
    expect(kit.fall).toBeLessThan(200);
  });

  it("is for the hero only when physics2d has its own", async () => {
    const own = await play(
      "platformer({ gravity: 500, modules: { physics2d: { gravity: { y: 1500 } } } })",
    );
    const [kit, moon] = [await play("platformer()"), await play("platformer({ gravity: 500 })")];
    expect(own.fall).toBeCloseTo(kit.fall, 3);
    expect(own.jump).toBeCloseTo(moon.jump, 3);
  });
});
