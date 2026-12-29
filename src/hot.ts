// A level that is saved while the game runs: its hero stays where it is. Dev only: a shipped game
// has none of it.
import { onDestroy } from "#gwen/actor";
import { emit, useEngine } from "#gwen/core";
import { onExit } from "#gwen/scene";
import { defineStore, useStore } from "#gwen/store";
import { onBeforeUpdate } from "#gwen/system";
import { getCurrentScope, useLogger } from "@gwenjs/kit";
import { castShape } from "@gwenjs/physics2d";
import type { Physics2DAPI } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { freePlace } from "./free-place.js";
import type { Place, Reach } from "./free-place.js";
import { Groups } from "./groups.js";
import type { PlatformerLevel } from "./level-data.js";
import type { PlatformerMotion } from "./motion.js";
import { Score } from "./score.js";

/** The hero of the scene that a save took down. */
interface KeptHero {
  readonly at: Place;
  readonly velocity: Readonly<PlatformerMotion["velocity"]>;
  readonly reach: Reach;
  /** Nothing is under it, as far as the physics sees. */
  readonly falls: boolean;
}

/**
 * What a scene leaves to the one that a save puts in its place. GWEN gives a `scene` store from one
 * to the other, after a save with a mistake too, and drops it when the player leaves the scene.
 */
export const Left = /* @__PURE__ */ defineStore(
  "platformer:left",
  // One hero for each level of the scene, in the order of the calls. The points are the ones that a
  // save goes back to: a world says how many the hero came in with.
  (): { saved: boolean; heroes: (KeptHero | null)[]; points: number } => ({
    saved: false,
    heroes: [],
    points: 0,
  }),
  { scope: "scene" },
);

let visits = 0;
/** How many levels each scene has now. */
const calls = /* @__PURE__ */ new WeakMap<object, number>();
const motions = /* @__PURE__ */ new WeakMap<object, Map<EntityId, PlatformerMotion>>();
const motionsOf = (engine: object): Map<EntityId, PlatformerMotion> => {
  const known = motions.get(engine) ?? new Map<EntityId, PlatformerMotion>();
  motions.set(engine, known);
  return known;
};

/** Tells the level how fast this hero goes. Call it in the factory of the hero. */
export function keepMotion(id: EntityId, motion: PlatformerMotion): void {
  const known = motionsOf(useEngine());
  known.set(id, motion);
  // A hot edit of the actor gives a new motion to the same hero.
  onDestroy(() => {
    if (known.get(id) === motion) known.delete(id);
  });
}

/** The size of a hero is the one of its colliders: this asks the physics where they end. */
function reachOf(physics: Physics2DAPI, id: EntityId, [x = 0, y = 0]: Place): Reach {
  const holds = (dx: number, dy: number): boolean =>
    physics.pointQuery(x + dx, y + dy, { groups: Groups.hero }).includes(id);
  const far = (dx: number, dy: number): number => {
    if (!holds(0, 0)) return 0;
    let [inside, outside] = [0, 1];
    while (holds(dx * outside, dy * outside)) [inside, outside] = [outside, outside * 2];
    for (let i = 0; i < 16; i += 1) {
      const middle = (inside + outside) / 2;
      if (holds(dx * middle, dy * middle)) inside = middle;
      else outside = middle;
    }
    return inside;
  };
  return { left: far(-1, 0), right: far(1, 0), up: far(0, -1), down: far(0, 1) };
}

/** `true` with no ground under any part of the hero: a level does not know the floors of its game. */
function fallsFrom(physics: Physics2DAPI, [x = 0, y = 0]: Place, { left, right }: Reach): boolean {
  const shape = { type: "box", w: left + right, h: 1 } as const;
  const origin = { x: x + (right - left) / 2, y };
  const down = { x: 0, y: 1 };
  return !castShape(physics, { shape, origin, direction: down, groups: Groups.ground }).hit;
}

/**
 * Makes a level go on after a save. The hero keeps its place and its speed. The enemies and the coins
 * are back, and the score is the one of its start: a coin that is back is never counted twice.
 */
export function useHotLevel(level: PlatformerLevel): {
  /** Where the hero starts. */
  start(): Place;
  /** The hero is made: the level is ready. */
  entered(hero: EntityId): void;
} {
  const engine = useEngine();
  const logger = useLogger();
  const left = useStore(Left);
  const score = useStore(Score);
  const physics = engine.tryInject("physics2d");
  const scene = getCurrentScope() ?? engine;
  const nth = calls.get(scene) ?? 0;
  calls.set(scene, nth + 1);
  const { saved } = left;
  const kept = left.heroes[nth] ?? undefined;
  let hero: EntityId | undefined;
  let still = kept !== undefined;
  let told = !saved && visits++ === 0;
  // Not in `entered`: the systems of a scene hear nothing before its first frame.
  onBeforeUpdate(() => {
    if (told || hero === undefined) return;
    told = true;
    emit("platformer:reload", hero);
  });
  onExit(() => {
    left.saved = true;
    left.heroes[nth] = null;
    // A hero that is hurt may be gone.
    if (hero === undefined || !physics?.hasBody(hero)) return;
    const pose = physics.getPosition(hero);
    if (pose === null) return;
    const at = [pose.x, pose.y];
    const velocity = { x: 0, y: 0, ...motionsOf(engine).get(hero)?.velocity };
    const reach = reachOf(physics, hero, at);
    left.heroes[nth] = { at, velocity, reach, falls: fallsFrom(physics, at, reach) };
  });
  return {
    start() {
      if (kept === undefined) return level.hero.at;
      const { at, block, fell } = freePlace(level, kept);
      if (block === undefined && !fell) return at;
      still = false;
      const was = fell
        ? "The hero fell under the level"
        : `The save put the hero inside level.blocks.${block}`;
      const where = at === level.hero.at ? "back at its start" : "at the nearest free place";
      logger.warn(`${was}. It is now ${where}: [${at.join(", ")}].`);
      return at;
    },
    entered(id) {
      hero = id;
      if (!saved) return;
      score.points = left.points;
      if (kept && still) Object.assign(motionsOf(engine).get(id)?.velocity ?? {}, kept.velocity);
    },
  };
}
