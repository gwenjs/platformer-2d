// For `gwen.config.ts`: the kit, with the modules that it brings. It runs in the build, so it takes
// nothing of the main entry, and a package that a game may not have comes by `import()` only.
import { defineGwenModule, optionalModule } from "@gwenjs/kit/module";
import physics2d from "@gwenjs/physics2d/module";
import type { PlatformerControls } from "./keys.js";
import type { PlatformerMotionSettings } from "./motion.js";
import { checkOptions } from "./options.js";
import { KIT_SETTINGS } from "./settings.js";

/**
 * What a game gives to `platformer()`: the settings of all its heroes, and their keys. `gravity`
 * pulls the crates and the other dynamic bodies too.
 */
export interface PlatformerOptions extends Partial<PlatformerMotionSettings> {
  /** The keys of the hero. They are for `@gwenjs/input`: with `modules: { input: false }`, nothing reads them. */
  controls?: PlatformerControls;
}

/** The same ones, with the defaults. */
interface AllOptions extends PlatformerMotionSettings {
  controls: PlatformerControls;
}
const defaults: AllOptions = { ...KIT_SETTINGS, controls: {} };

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
  validate: (options: AllOptions) => checkOptions(options),
  modules: (options: AllOptions) => {
    // It is read before the check: a wrong option is said once, by the check.
    const { gravity, controls } = checkOptions(options).length > 0 ? defaults : options;
    return {
      physics2d: physics2d({ gravity: { y: gravity } }),
      camera: optionalModule(async () => (await import("@gwenjs/camera2d/module")).default()),
      input: optionalModule(async () => {
        const [{ default: input }, { createPlatformerContext }] = await Promise.all([
          import("@gwenjs/input/module"),
          import("./keys.js"),
        ]);
        return input({ contexts: { "platformer:controls": createPlatformerContext(controls) } });
      }),
      renderer: optionalModule(async () =>
        (await import("@gwenjs/renderer-html/module")).default(),
      ),
    };
  },
  setup({ controls: _controls, ...settings }, kit) {
    // Without the plugin, a hero has the settings of the kit: a game that changes none does not hold it.
    const kept = new Map<string, number>(Object.entries(KIT_SETTINGS));
    const changed = Object.entries(settings).filter(([name, value]) => value !== kept.get(name));
    if (changed.length > 0)
      kit.addPlugin({
        src: "@gwenjs/platformer-2d",
        export: "PlatformerPlugin",
        name: "platformer",
        provides: ["platformer:settings"],
        options: Object.fromEntries(changed),
      });
  },
});
