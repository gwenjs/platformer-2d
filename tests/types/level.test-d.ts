import { defineActor } from "#gwen/actor";
import { useBoxCollider } from "@gwenjs/physics2d";
import type {
  BlockProps,
  EnemyProps,
  HeroProps,
  PlatformerIntent,
  PlatformerLevel,
  PlatformProps,
} from "@gwenjs/platformer-2d";
import { Groups, usePlatformerMovement } from "@gwenjs/platformer-2d";
import { describe, expectTypeOf, it } from "vitest";
import cave from "../fixtures/cave.json";

describe("a level", () => {
  it("is an imported JSON file, with no cast", () => {
    expectTypeOf(cave).toExtend<PlatformerLevel>();
    const level: PlatformerLevel = cave;
    expectTypeOf(level.blocks[0]).not.toBeAny();
  });

  it("refuses a key that does not exist", () => {
    const hero = { at: [0, 0] };
    // @ts-expect-error `enemies`
    const typo: PlatformerLevel = { hero, blocks: [], enemis: [] };
    // @ts-expect-error a coin is a place
    const coin: PlatformerLevel = { hero, blocks: [], coins: [{ x: 1, y: 2 }] };
    expectTypeOf([typo, coin]).toExtend<PlatformerLevel[]>();
  });
});

describe("what a level gives to an actor", () => {
  const intent = (): PlatformerIntent => ({ x: 0, jumpPressed: false, jumpHeld: false });

  it("the hero: its settings, ready for the movement, and its start as two numbers", () => {
    defineActor("hero", (props: HeroProps) => {
      const movement = usePlatformerMovement({ ...props, intent });
      movement.teleport(...props.at);
    });
    expectTypeOf<HeroProps["at"]>().toEqualTypeOf<readonly [x: number, y: number]>();
    expectTypeOf<HeroProps["gravity"]>().toEqualTypeOf<number | undefined>();
  });

  it("the blocks: boxes ready for `useBoxCollider`", () => {
    defineActor("block", ({ boxes, name }: BlockProps) => {
      for (const box of boxes) useBoxCollider({ ...box, group: Groups.ground });
      // A spread hides a field that the collider does not know.
      type Options = Parameters<typeof useBoxCollider>[0];
      expectTypeOf<keyof (typeof boxes)[number]>().toExtend<keyof Options>();
      expectTypeOf(name).toEqualTypeOf<string | undefined>();
    });
  });

  it("a platform and an enemy: a path, and the size of a platform", () => {
    expectTypeOf<PlatformProps>().toExtend<EnemyProps>();
    expectTypeOf<Pick<PlatformProps, "w" | "h">>().toEqualTypeOf<{
      readonly w: number;
      readonly h: number;
    }>();
    const line = { from: 0, to: 100, speed: 60 };
    expectTypeOf(line).toExtend<EnemyProps>();
    expectTypeOf({ ...line, vertical: true }).toExtend<EnemyProps>();
  });
});
