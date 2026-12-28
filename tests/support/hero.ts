import { useBoxCollider } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { Groups, usePlatformerMovement } from "../../src/index.js";
import type { PlatformerMotionSettings, PlatformerMovement } from "../../src/index.js";
import type { World } from "./world.js";

/** The size of the hero of the tests. */
export const HERO = { w: 20, h: 40 };

export interface TestHero {
  readonly id: EntityId;
  readonly movement: PlatformerMovement;
  /** What its player holds. The press of a jump is the step where `jump` becomes `true`. */
  readonly hold: { x: number; y: number; jump: boolean };
}

/** Spawns a hero whose centre is at a place. `add` runs in its factory. */
export async function spawnHero(
  world: World,
  x: number,
  y: number,
  settings: Partial<PlatformerMotionSettings> = {},
  add: (movement: PlatformerMovement) => void = () => undefined,
): Promise<TestHero> {
  const hold = { x: 0, y: 0, jump: false };
  let held = false;
  let movement: PlatformerMovement | undefined;
  const id = await world.spawn(x, y, () => {
    movement = usePlatformerMovement({
      ...settings,
      intent: () => {
        const jumpPressed = hold.jump && !held;
        held = hold.jump;
        return { x: hold.x, y: hold.y, jumpPressed, jumpHeld: hold.jump };
      },
    });
    useBoxCollider({ ...HERO, group: Groups.hero });
    add(movement);
  });
  if (movement === undefined) throw new Error("the hero did not start");
  return { id, movement, hold };
}
