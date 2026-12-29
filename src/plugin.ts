import { definePlugin } from "@gwenjs/kit/plugin";
import type { PlatformerMotionSettings } from "./motion.js";
import { checkSettings } from "./options.js";

declare module "@gwenjs/schema" {
  interface GwenProvides {
    /** The settings of the game, for all its heroes. */
    "platformer:settings": Readonly<Partial<PlatformerMotionSettings>>;
  }
}

/** Its type gives the names of the settings to `PlatformerPlugin`. */
const NONE: Readonly<Partial<PlatformerMotionSettings>> = {};

/**
 * Gives settings of the movement to all the heroes of a game. A world, a level or a hero that has its
 * own wins over them. Without this plugin, the heroes have the settings of the kit.
 * In dev, a wrong setting stops the game, with its name.
 *
 * @example
 * ```ts
 * await engine.use(PlatformerPlugin({ gravity: 900, run: 300 }));
 * ```
 */
export const PlatformerPlugin = /* @__PURE__ */ definePlugin(
  {
    provides: ["platformer:settings"],
    options: {
      defaults: NONE,
      validate: (settings) => (__GWEN_DEV__ ? checkSettings(settings) : []),
    },
  },
  (settings) => ({
    name: "platformer",
    setup(engine) {
      engine.provide("platformer:settings", settings);
    },
  }),
);
