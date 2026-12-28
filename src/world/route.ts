// Which level the factory of a scene makes. It cannot read the params of its move yet, so a door
// leaves a note for it. With gwenjs/gwen#2103, the params are enough and this file goes away.
import { useEngine, useHook } from "#gwen/core";
import { useOwnerScene, useScenes } from "#gwen/scene";
import { GwenContextError, GwenContextErrorCodes, useLogger } from "@gwenjs/kit";
import type { GwenSceneName } from "@gwenjs/schema";
import { PlatformerError } from "../errors.js";
import type { World, WorldLevel } from "./data.js";

/** Where a hero goes, or where it is. */
interface Stop {
  readonly level: string;
  readonly place?: string | undefined;
}
/** For one engine: what a door asked for, and what each scene plays. */
interface Notes {
  asked?: (Stop & { readonly scene: GwenSceneName }) | undefined;
  readonly played: Map<GwenSceneName, Stop>;
}
const notes = /* @__PURE__ */ new WeakMap<object, Notes>();

/** The level that this scene makes, and the way to the others. Call it in the factory of the scene. */
export function useRoute(world: World): {
  readonly here: Stop & { readonly data: WorldLevel };
  /** Throws when the params of the move are not the ones that the factory went by. */
  check(params: Readonly<Record<string, unknown>> | undefined): void;
  go(to: Stop): void;
} {
  const scene = useOwnerScene();
  if (scene === null)
    throw new GwenContextError(GwenContextErrorCodes.OUTSIDE_SCENE_CONTEXT, "useWorldLevel");
  const engine = useEngine();
  const logger = useLogger();
  const scenes = useScenes();
  const { start, levels } = world;
  const sceneOf = (level: string): GwenSceneName => world.scenes?.[level] ?? world.scene ?? "Level";
  const wrong = (message: string, hint = "Go through a door of the world."): PlatformerError =>
    new PlatformerError("PLATFORMER:WORLD_MOVE", message, { composable: "useWorldLevel", hint });
  // With no params: the start of the world, or the first level of a scene that has its own.
  const level = [start, ...Object.keys(levels)].find((name) => sceneOf(name) === scene);
  if (level === undefined)
    throw wrong(
      `No level of the world is for the scene "${scene}".`,
      `Write \`scene: "${scene}"\` in \`defineWorld\`.`,
    );
  const first: Stop = { level };
  const known = notes.get(engine) ?? { played: new Map<GwenSceneName, Stop>() };
  notes.set(engine, known);
  const asked = known.asked?.scene === scene ? known.asked : undefined;
  if (asked) known.asked = undefined;
  // No door: the scene is made again, after a save, a move that failed or a `back()`.
  const again = scenes.history.includes(scene) ? known.played.get(scene) : undefined;
  const here = asked ?? again ?? first;
  const data = levels[here.level];
  if (data === undefined)
    throw wrong(
      `The world has no level ${JSON.stringify(here.level)}.`,
      "Give it in `levels`, or write another name in `start` and in the `to` of the doors.",
    );
  // The move is over: what this scene plays is what comes back.
  useHook("scene:enter", () => void known.played.set(scene, here));
  return {
    here: { ...here, data },
    check(params) {
      const { level, place } = params === undefined ? first : params;
      if (level === here.level && place === here.place) return;
      const [asks, made] = [params ?? {}, { level: here.level, place: here.place }].map((names) =>
        JSON.stringify(names),
      );
      throw wrong(`The scene "${scene}" was asked for ${asks}, and it made ${made}.`);
    },
    go({ level, place }) {
      const note = { scene: sceneOf(level), level, place };
      known.asked = note;
      const params = place === undefined ? { level } : { level, place };
      scenes
        .replace(note.scene, params)
        .catch((error: unknown) => logger.error(`The way to ${level} failed.`, { error }))
        // A note that nobody took is for no other move.
        .finally(() => {
          if (known.asked === note) known.asked = undefined;
        });
    },
  };
}
