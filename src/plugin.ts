import { definePlugin } from "@gwenjs/kit/plugin";
import type { PlatformerMotionSettings } from "./motion.js";

declare module "@gwenjs/schema" {
  interface GwenProvides {
    /** The settings of `gwen.config.ts`. */
    platformer: Readonly<Partial<PlatformerMotionSettings>>;
  }
}

/**
 * Gives settings of the movement to all the heroes of a game. A world, a level or a hero that has its
 * own wins over them. Without this plugin, the heroes have the settings of the kit.
 *
 * @example
 * ```ts
 * await engine.use(PlatformerPlugin({ gravity: 900, run: 300 }));
 * ```
 */
export const PlatformerPlugin = /* @__PURE__ */ definePlugin(
  { provides: ["platformer"], options: { defaults: {} } },
  (settings: Partial<PlatformerMotionSettings>) => ({
    name: "platformer",
    setup(engine) {
      engine.provide("platformer", settings);
    },
  }),
);
