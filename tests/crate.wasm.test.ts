import { onUpdate } from "#gwen/system";
import { useBoxCollider, useCharacterController, useDynamicBody } from "@gwenjs/physics2d";
import type { UseCharacterControllerHandle } from "@gwenjs/physics2d";
import { afterEach, describe, expect, it } from "vitest";
import { Groups } from "../src/index.js";
import { closeWorlds, openWorld } from "./support/world.js";

afterEach(closeWorlds);

const FLOOR = 300;
const CRATE = 40;

describe("a crate of the game in the group prop", () => {
  it("rests on the floor, and the hero that jumps on it stands on it", async () => {
    const world = await openWorld();
    await world.block({ x: 0, y: FLOOR + 20, w: 1000, h: 40, group: Groups.ground });
    const crate = await world.spawn(100, FLOOR - 80, () => {
      useDynamicBody({ fixedRotation: true });
      useBoxCollider({ w: CRATE, h: CRATE, group: Groups.prop });
    });
    // The hero of a game with its own controls: `keys` is what its player holds.
    const keys = { right: false, jump: false };
    let body: UseCharacterControllerHandle | undefined;
    const hero = await world.spawn(0, FLOOR - 21, () => {
      const controller = useCharacterController({ stepHeight: 0 });
      body = controller;
      useBoxCollider({ w: 20, h: 40, group: Groups.hero });
      const velocity = { x: 0, y: 0 };
      onUpdate((dt) => {
        velocity.x = keys.right ? 120 : 0;
        velocity.y = controller.grounded ? (keys.jump ? -500 : 0) : velocity.y + 1200 * dt;
        controller.move(velocity, dt);
      });
    });

    await world.advance(90);
    expect(world.at(crate).y).toBeCloseTo(FLOOR - CRATE / 2, 0);

    keys.jump = keys.right = true;
    await world.advance(50);
    keys.jump = keys.right = false;
    await world.advance(60);

    expect(body?.groundEntity).toBe(crate);
    expect(world.at(hero).y).toBeCloseTo(FLOOR - CRATE - 20, 0);
  });
});
