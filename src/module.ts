// For `gwen.config.ts`: the kit, with the modules that it brings. It runs in the build, so it takes
// nothing of the main entry, and a package that a game may not have comes by `import()` only.
import { defineGwenModule, optionalModule } from "@gwenjs/kit/module";
import physics2d from "@gwenjs/physics2d/module";
import type { PlatformerControls } from "./keys.js";
import type { PlatformerMotionSettings } from "./motion.js";
import { KIT_SETTINGS } from "./settings.js";

/** What a game gives to `platformer()`: the settings of all its heroes, and their keys. */
export interface PlatformerOptions extends PlatformerMotionSettings {
  /** The keys of the hero. */
  controls: PlatformerControls;
}

const defaults: PlatformerOptions = { ...KIT_SETTINGS, controls: {} };

/**
 * The kit in one line of `gwen.config.ts`.
 *
 * @example
 * ```ts
 * modules: [platformer({ gravity: 900, controls: { jump: ["KeyW"] } })]
 * ```
 */
export default defineGwenModule({
  meta: { name: "@gwenjs/platformer-2d" },
  defaults,
  modules: (_options: PlatformerOptions) => ({
    physics2d: physics2d(),
    camera: optionalModule(async () => (await import("@gwenjs/camera2d/module")).default()),
    input: optionalModule(async () => {
      const [{ default: input }, { createPlatformerContext }] = await Promise.all([
        import("@gwenjs/input/module"),
        import("./keys.js"),
      ]);
      return input({ contexts: { "platformer:controls": createPlatformerContext() } });
    }),
    renderer: optionalModule(async () => (await import("@gwenjs/renderer-html/module")).default()),
  }),
  setup: () => undefined,
});
