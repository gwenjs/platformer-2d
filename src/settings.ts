// The settings of the movement: who gives them, and who wins. No import: `./module` reads this file.
import type { PlatformerMotionSettings } from "./motion.js";

type Settings = PlatformerMotionSettings;

/** What the kit takes when nobody gives a setting. */
export const KIT_SETTINGS: Readonly<Settings> = {
  run: 240,
  jump: 600,
  gravity: 1500,
  coyoteTime: 0.1,
  jumpBuffer: 0.1,
  shortJump: 0.5,
};

/** The settings of the first one, then the ones of the second one that it does not have. */
export function settingsOf(first: Partial<Settings>, second: Partial<Settings>): Partial<Settings> {
  const settings: Partial<Settings> = {};
  let name: keyof Settings;
  for (name in KIT_SETTINGS) {
    const value = first[name] ?? second[name];
    if (value !== undefined) settings[name] = value;
  }
  return settings;
}
