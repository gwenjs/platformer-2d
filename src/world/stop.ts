// What a scene plays: the level and the place that the params of its move name.
import { useOwnerScene } from "#gwen/scene";
import { GwenContextError, GwenContextErrorCodes, useLogger } from "@gwenjs/kit";
import type { GwenSceneName } from "@gwenjs/schema";
import { PlatformerError } from "../errors.js";
import type { World, WorldLevel } from "./data.js";

export interface Stop {
  readonly level: string;
  readonly place?: string | undefined;
}
/** The `self` of a scene: the params of its move say what it plays. */
export interface MovedScene {
  /** From a door: the level and the place it leads to. None: the start of the world. */
  readonly params: { readonly level?: unknown; readonly place?: unknown } | undefined;
}

/** What the params of a move named when a scene played them. After a save, GWEN gives them again. */
const played = /* @__PURE__ */ new WeakMap<object, string>();

export const sceneOf = (world: World, level: string): GwenSceneName =>
  world.scenes?.[level] ?? world.scene ?? "Level";

/** The level that this scene plays. Call it in the factory of the scene. */
export function useStop(world: World, self: MovedScene): Stop & { readonly data: WorldLevel } {
  const scene = useOwnerScene();
  if (scene === null)
    throw new GwenContextError(GwenContextErrorCodes.OUTSIDE_SCENE_CONTEXT, "useWorldLevel");
  const { start, levels } = world;
  const wrong = (message: string, hint: string): PlatformerError =>
    new PlatformerError("PLATFORMER:WORLD_MOVE", message, { composable: "useWorldLevel", hint });
  // With no `(self)` in the factory, `self` is the window: each door would lead to the start.
  if (__GWEN_DEV__ && !Object.hasOwn(self ?? {}, "params"))
    throw wrong(
      `The scene "${scene}" does not give its \`self\` to \`useWorldLevel\`.`,
      "Write its factory `(self) => { … }`, and `useWorldLevel(world, self, …)` in it.",
    );
  const { level: to, place: at } = self.params ?? {};
  // With no name: the start of the world, or the first level of a scene that has its own.
  const first = [start, ...Object.keys(levels)].find((name) => sceneOf(world, name) === scene);
  if (first === undefined)
    throw wrong(
      `No level of the world is for the scene "${scene}".`,
      `Write \`scene: "${scene}"\` in \`defineWorld\`, or \`scenes\` for one level only.`,
    );
  let level = String(to ?? first);
  let place = at === undefined ? undefined : String(at);
  // A save may have changed these names: the game goes on, and a move that fails can come back here.
  const asked = __GWEN_DEV__ ? JSON.stringify({ scene, level: to, place: at }) : "";
  if (__GWEN_DEV__ && self.params && played.get(self.params) === asked) {
    const known = sceneOf(world, level) === scene ? levels[level] : undefined;
    if (!known || (place !== undefined && !known.places?.[place])) {
      if (!known) level = first;
      place = undefined;
      useLogger().warn(`After a save, nothing is at ${asked}. The scene plays "${level}".`);
    }
  }
  const data = levels[level];
  if (data === undefined)
    throw wrong(
      `The world has no level ${JSON.stringify(level)}.`,
      "Give it in `levels`, or write another name in `start` and in the `to` of the doors.",
    );
  const its = sceneOf(world, level);
  if (its !== scene)
    throw wrong(
      `The level "${level}" is for the scene "${its}", and the scene "${scene}" was asked for it.`,
      `Go through a door of the world, or write \`scenes.replace("${its}", { level: "${level}" })\`.`,
    );
  if (place !== undefined && !data.places?.[place])
    throw wrong(
      `The level "${level}" has no place ${JSON.stringify(place)}.`,
      "Give it in the `places` of the level, or leave `place` out: the hero is then at its start.",
    );
  if (__GWEN_DEV__ && self.params) played.set(self.params, asked);
  return { level, place, data };
}
