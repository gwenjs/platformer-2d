// Which level the factory of a scene makes. It cannot read the params of its move yet, so a door
// leaves a note for it. With gwenjs/gwen#2103, the params are enough and this file goes away.
import { useEngine, useHook } from "#gwen/core";
import { useOwnerScene, useScenes } from "#gwen/scene";
import { GwenContextError, GwenContextErrorCodes, useLogger } from "@gwenjs/kit";
import type { GwenSceneName, GwenSceneNavigator } from "@gwenjs/schema";
import { PlatformerError } from "../errors.js";
import type { World, WorldLevel } from "./data.js";

/** Where a hero goes, or where it is. */
interface Stop {
  readonly level: string;
  readonly place?: string | undefined;
}
/** What a door asked for. */
interface Note extends Stop {
  readonly scene: GwenSceneName;
  readonly move: Promise<unknown>;
  /** The factory of its scene read it. */
  read: boolean;
}
/** For one engine. */
interface Notes {
  /** The moves that are not over, in the order of the navigator: one runs, one waits. */
  asked: Note[];
  /** A move failed after its first scene was left: the next factory puts this scene back. */
  failed: boolean;
  /** What each scene plays, and the first level of its world for this scene. */
  readonly played: Map<GwenSceneName, Stop & { readonly first: string }>;
}
const notes = /* @__PURE__ */ new WeakMap<object, Notes>();

function notesOf(engine: ReturnType<typeof useEngine>, scenes: GwenSceneNavigator): Notes {
  const known = notes.get(engine);
  if (known) return known;
  const made: Notes = { asked: [], failed: false, played: new Map() };
  notes.set(engine, made);
  // On the engine: when a move fails, the scene it left is gone, and its hooks too.
  engine.hooks.hook("scene:error", () => void (made.failed = scenes.stack.length === 0));
  engine.hooks.hook("scene:enter", () => void (made.failed = false));
  return made;
}

/** The level that this scene makes, and the way to the others. Call it in the factory of the scene. */
export function useRoute(world: World): {
  readonly here: Stop & { readonly data: WorldLevel };
  /** Throws when the params of the move are not the ones that the factory went by. */
  check(params: Readonly<Record<string, unknown>> | undefined): void;
  go(to: Stop): void;
  /** A door opened, and its move is not over. */
  leaves(): boolean;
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
      `Write \`scene: "${scene}"\` in \`defineWorld\`, or \`scenes\` for one level only.`,
    );
  const first: Stop = { level };
  const known = notesOf(engine, scenes);
  // A move that failed puts back the scene it left: the note of a door that waits is not for it.
  const undone =
    scenes.stack.length === 0 && (known.failed || known.asked.some(({ read }) => read));
  const asked = undone
    ? undefined
    : known.asked.find(({ scene: to, read }) => to === scene && !read);
  if (asked) asked.read = true;
  // No door: the scene is made again, after a save, a move that failed or a `back()`.
  const again = scenes.history.includes(scene) ? known.played.get(scene) : undefined;
  // Another world starts at another level, or has other levels.
  const here = asked ?? (again?.first === level && levels[again.level] ? again : first);
  const data = levels[here.level];
  if (data === undefined)
    throw wrong(
      `The world has no level ${JSON.stringify(here.level)}.`,
      "Give it in `levels`, or write another name in `start` and in the `to` of the doors.",
    );
  // The move is over: what this scene plays is what comes back.
  useHook("scene:enter", () => void known.played.set(scene, { ...here, first: level }));
  return {
    here: { ...here, data },
    leaves: () => known.asked.length > 0,
    check(params) {
      const { level = first.level, place } = params ?? {};
      if (level === here.level && place === here.place) return;
      // A move by hand read the note of a door that waits: it is still for this door.
      if (asked) asked.read = false;
      const [asks, made] = [params ?? {}, { level: here.level, place: here.place }].map((names) =>
        JSON.stringify(names),
      );
      throw wrong(`The scene "${scene}" was asked for ${asks}, and it made ${made}.`);
    },
    go({ level, place }) {
      const to = sceneOf(level);
      const move = scenes.replace(to, place === undefined ? { level } : { level, place });
      // Two heroes in one door: the navigator makes one move.
      if (known.asked.some((note) => note.move === move)) return;
      known.asked.push({ scene: to, level, place, move, read: false });
      const over = (): void => {
        known.asked = known.asked.filter((note) => note.move !== move);
      };
      move.then(over, (error: unknown) => {
        over();
        logger.error(`The way to ${level} failed.`, { error });
      });
    },
  };
}
