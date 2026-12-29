// A game with a world of three levels, through the real navigator, on the real WASM of physics2d.
import { defineScene, onEnter, useScenes } from "#gwen/scene";
import type { SceneOptions, SceneSelf } from "#gwen/scene";
import { hotReplaceScene, startScenes } from "@gwenjs/core/testing";
import { useGravity } from "@gwenjs/physics2d";
import type { GwenSceneNavigator } from "@gwenjs/schema";
import { expect } from "vitest";
import type { HeroProps, PlacedLevel } from "../../src/index.js";
import { useDoor, useWorldLevel } from "../../src/world.js";
import type { DoorProps, World as Levels, WorldLevel } from "../../src/world.js";
import { RespawnPoint } from "../../src/actors.js";
import { HERO } from "./hero.js";
import { levelActors, recorder } from "./level.js";
import type { Made } from "./level.js";
import { openWorld } from "./world.js";
import type { World } from "./world.js";

/** The floor of a level: its top is at `y`, so a hero stands at `y - 20`. */
export const floor = (y: number) => ({ at: [300, y + 20], w: 800, h: 40 });
export const stand = (y: number) => y - HERO.h / 2;
const cave = { hero: { at: [0, stand(300)], run: 200 }, blocks: [floor(300)] };
const forest = {
  hero: { at: [0, stand(500)] },
  places: { gate: [400, stand(500)] },
  blocks: [floor(500)],
};
const castle = {
  hero: { at: [0, stand(700)] },
  places: { tower: [250, stand(700)] },
  blocks: [floor(700)],
};
export const levels = { cave, forest, castle } satisfies Record<string, WorldLevel>;
/** The same names, and a level can be missing in a build. */
export type Shipped = { [Name in keyof typeof levels]?: (typeof levels)[Name] | undefined };
/** The hero of `cave` walks to it in half a second. */
export const at = [100, 270];

interface Shown extends PlacedLevel {
  readonly level: string;
  restart(): void;
}
export interface Game {
  readonly world: World;
  readonly scenes: GwenSceneNavigator;
  readonly hold: { x: number; jump: boolean };
  readonly doors: readonly Made<DoorProps>[];
  readonly heroes: readonly Made<HeroProps>[];
  /** The levels that the factories made, in their order. */
  readonly shown: readonly Shown[];
  /** What a save of the world, or of a level, does to the scene `Level`. */
  save(): Promise<void>;
  /** What the hero does when it is hurt. */
  respawn(): void;
  /** The level on the screen: its name, and where its hero is. */
  now(): readonly [level: string, x: number, y: number];
  /** Holds right until the hero went through a door, or `doors` of them, and lets the move end. */
  walk(doors?: number): Promise<void>;
}

/** A game with a scene `Level`, a scene `Boss` and a scene `Shop` with no level. */
export async function play(
  levelsOf: Levels<Shipped>,
  options: { level?: SceneOptions; boss?: SceneOptions; onBuild?: (level: string) => void } = {},
): Promise<Game> {
  const world = await openWorld();
  const { hold, movements, hero, block } = levelActors();
  const door = recorder<DoorProps>("door", (props) => useDoor(props));
  const shown: Shown[] = [];
  const factory = (self: SceneSelf) => {
    const placed = useWorldLevel(levelsOf, self, {
      hero: hero.actor,
      block: block.actor,
      door: door.actor,
      respawn: RespawnPoint,
      gravity: useGravity,
    });
    shown.push(placed);
    options.onBuild?.(placed.level);
  };
  let level = defineScene("Level", factory, options.level);
  await startScenes(
    world.engine,
    (registry) => {
      registry.register(level);
      registry.register(defineScene("Boss", factory, options.boss));
      registry.register(defineScene("Shop", () => undefined));
      const menu = () => {
        onEnter(() => {
          throw new Error("no menu");
        });
      };
      registry.register(defineScene("Menu", menu, { overlay: "passthrough" }));
    },
    "Level",
  );
  const now = () => {
    const last = shown.at(-1);
    if (last === undefined) throw new Error("no level");
    const { x, y } = world.at(last.hero.entityId);
    return [last.level, Math.round(x), Math.round(y)] as const;
  };
  return {
    world,
    scenes: world.engine.run(() => useScenes()),
    hold,
    doors: door.made,
    heroes: hero.made,
    shown,
    now,
    async save() {
      const edited = defineScene("Level", factory, options.level);
      await hotReplaceScene(level, edited);
      level = edited;
    },
    respawn: () => movements.at(-1)?.respawn(),
    async walk(doors = 1) {
      let through = 0;
      const stop = world.engine.hooks.hook("platformer:door", () => void (through += 1));
      hold.x = 1;
      for (let i = 0; i < 120 && through < doors; i += 1) await world.advance(1);
      hold.x = 0;
      stop();
      expect(through).toBe(doors);
      await settle(world);
    },
  };
}
export const names = (game: Game) => game.shown.map(({ level }) => level);
/** Lets the navigator end what was asked, and the physics make a step of it. */
export async function settle(world: World): Promise<void> {
  for (let i = 0; i < 10; i += 1) await world.advance(1);
}
