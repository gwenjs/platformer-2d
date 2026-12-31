import { defineActor } from "#gwen/actor";
import { useBoxCollider, useGravity } from "@gwenjs/physics2d";
import type {
  BlockProps,
  EnemyProps,
  HeroProps,
  PlatformerIntent,
  PlatformerLevel,
  PlatformProps,
  RespawnPointProps,
} from "@gwenjs/platformer-2d";
import {
  Groups,
  platformerLevel,
  usePlatformerLevel,
  usePlatformerMovement,
} from "@gwenjs/platformer-2d";
import { describe, expectTypeOf, it } from "vitest";
import cave from "../fixtures/cave.json";

describe("a level", () => {
  it("is an imported JSON file, with no cast", () => {
    expectTypeOf(cave).toExtend<PlatformerLevel>();
    const level: PlatformerLevel = cave;
    expectTypeOf(level.blocks[0]).not.toBeAny();
    // The import of a file hides a key that the level does not know.
    type Line<List> = NonNullable<List> extends readonly (infer Item)[] ? Item : never;
    type Level = PlatformerLevel;
    expectTypeOf<keyof typeof cave>().toExtend<keyof Level>();
    expectTypeOf<keyof typeof cave.hero>().toExtend<keyof Level["hero"]>();
    expectTypeOf<keyof (typeof cave.blocks)[0]>().toExtend<keyof Line<Level["blocks"]>>();
    expectTypeOf<keyof (typeof cave.platforms)[0]>().toExtend<keyof Line<Level["platforms"]>>();
    expectTypeOf<keyof (typeof cave.respawns)[0]>().toExtend<keyof Line<Level["respawns"]>>();
    expectTypeOf<keyof (typeof cave.enemies)[0]>().toExtend<keyof Line<Level["enemies"]>>();
  });

  it("in TypeScript, refuses a key that does not exist, and a value of another type", () => {
    const hero = { at: [0, 0] };
    const coins: PlatformerLevel = { hero, blocks: [], coins: [[1, 2]] };
    // @ts-expect-error `enemies`
    const typo: PlatformerLevel = { hero, blocks: [], enemis: [] };
    // @ts-expect-error a coin is a place
    const coin: PlatformerLevel = { hero, blocks: [], coins: [{ x: 1, y: 2 }] };
    // @ts-expect-error a setting is a number
    const text: PlatformerLevel = { hero, blocks: [], gravity: "400" };
    // @ts-expect-error a setting of the hero too
    const heroText: PlatformerLevel = { hero: { at: [0, 0], jump: "400" }, blocks: [] };
    expectTypeOf([coins, typo, coin, text, heroText]).toExtend<PlatformerLevel[]>();
  });
});

describe("platformerLevel", () => {
  const hero = { at: [0, 0] };

  it("refuses a key that does not exist, at each depth, and a value of another type", () => {
    // @ts-expect-error `enemies`
    platformerLevel({ hero, blocks: [], enemis: [] });
    // @ts-expect-error a block has no colour
    platformerLevel({ hero, blocks: [{ at: [0, 9], w: 1, h: 1, color: "red" }] });
    // @ts-expect-error a coin is a place
    platformerLevel({ hero, blocks: [], coins: [{ x: 1, y: 2 }] });
    // @ts-expect-error a level has blocks
    platformerLevel({ hero });
  });

  it("knows the lists of the level and the names of its places", () => {
    const level = platformerLevel({ hero, blocks: [], enemies: [], places: { gate: [1, 2] } });
    expectTypeOf<keyof typeof level>().toEqualTypeOf<"hero" | "blocks" | "enemies" | "places">();
    expectTypeOf<keyof typeof level.places>().toEqualTypeOf<"gate">();
    expectTypeOf(level.enemies).toEqualTypeOf<never[]>();
    expectTypeOf(platformerLevel(cave)).toEqualTypeOf<typeof cave>();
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
    expectTypeOf<Pick<HeroProps, "gravity">>().toEqualTypeOf<{ readonly gravity?: number }>();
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
    type Path = "from" | "to" | "speed";
    expectTypeOf<Pick<EnemyProps, Path>>().toEqualTypeOf<Readonly<Record<Path, number>>>();
  });
});

describe("usePlatformerLevel", () => {
  const Hero = defineActor("hero", (_props: HeroProps) => ({}));
  const Block = defineActor("block", (_props: BlockProps) => ({}));
  const Platform = defineActor("platform", (_props: PlatformProps) => ({}));
  const Enemy = defineActor("enemy", (_props: EnemyProps) => ({}));
  const Coin = defineActor("coin", () => ({}));
  const Respawn = defineActor("respawn", (_props: RespawnPointProps) => ({}));
  const hero = { at: [0, 0] };
  const scenery = {
    hero: Hero,
    block: Block,
    platform: Platform,
    coin: Coin,
    gravity: useGravity,
  };
  const all = { ...scenery, enemy: Enemy, respawn: Respawn };

  it("takes a level and the actors that play it, whatever they return", () => {
    usePlatformerLevel(cave, all);
    usePlatformerLevel({ hero, blocks: [] }, { hero: Hero, block: Block });
    usePlatformerLevel({ hero, blocks: [], coins: [] }, { hero: Hero, block: Block });
    usePlatformerLevel({ hero, blocks: [] }, { ...all, score: Coin });
  });

  it("names the actor that a list needs", () => {
    type Refused<Level extends PlatformerLevel> = Parameters<typeof usePlatformerLevel<Level>>[1];
    type Missing<Level extends PlatformerLevel> = {
      [Part in keyof Refused<Level>]-?: undefined extends Refused<Level>[Part] ? never : Part;
    }[keyof Refused<Level>];
    expectTypeOf<Missing<typeof cave>>().toEqualTypeOf<
      "hero" | "block" | "platform" | "enemy" | "coin" | "respawn" | "gravity"
    >();
    // @ts-expect-error `enemy` is missing
    usePlatformerLevel(cave, { ...scenery, respawn: Respawn });
    const annotated: PlatformerLevel = cave;
    // @ts-expect-error the type `PlatformerLevel` does not say which lists it has: all are needed
    usePlatformerLevel(annotated, { hero: Hero, block: Block });
    usePlatformerLevel(annotated, all);
    const byName = { full: cave, bare: { hero, blocks: [] } };
    const pick = (name: keyof typeof byName) => {
      usePlatformerLevel(byName[name], all);
      // @ts-expect-error one of the two levels has enemies
      usePlatformerLevel(byName[name], { hero: Hero, block: Block });
    };
    expectTypeOf(pick).returns.toBeVoid();
    // @ts-expect-error `coin` is missing
    usePlatformerLevel({ hero, blocks: [], coins: [[1, 2]] }, { hero: Hero, block: Block });
  });

  it("asks for `gravity` in a level that sets one, and not for the one of its hero", () => {
    const cast = { hero: Hero, block: Block };
    usePlatformerLevel({ hero: { at: [0, 0], gravity: 400 }, blocks: [] }, cast);
    usePlatformerLevel({ hero, blocks: [], gravity: 400 }, { ...cast, gravity: useGravity });
    // @ts-expect-error `gravity` is missing
    usePlatformerLevel({ hero, blocks: [], gravity: 400 }, cast);
    // @ts-expect-error a number is for the level: here, what applies it
    usePlatformerLevel({ hero, blocks: [], gravity: 400 }, { ...cast, gravity: 400 });
  });

  it("refuses a hero with no props, and an actor that wants more than the level gives", () => {
    // @ts-expect-error a hero with no props does not get the settings of the level
    usePlatformerLevel({ hero, blocks: [] }, { hero: Coin, block: Block });
    // @ts-expect-error an enemy has no size
    usePlatformerLevel(cave, { ...all, enemy: Platform });
    const Boss = defineActor("boss", (_props: EnemyProps & { hp: number }) => ({}));
    // @ts-expect-error a level gives no `hp`
    usePlatformerLevel(cave, { ...all, enemy: Boss });
  });
});
