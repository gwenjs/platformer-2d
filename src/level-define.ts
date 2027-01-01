import { checkLevel } from "./level-checks.js";
import type { WorldLevel } from "./world/data.js";

/**
 * A level in a file of its own: it gives the same data back, and TypeScript knows its lists and the
 * names of its places. A mistake in what is written here stops the build, at its line. A value that
 * the build does not read, such as an import, is checked in dev.
 *
 * @example
 * ```ts
 * export const cave = platformerLevel({
 *   hero: { at: [0, 280] },
 *   blocks: [{ at: [0, 320], w: 1000, h: 40 }],
 * });
 * ```
 */
export function platformerLevel<Level extends WorldLevel>(
  // The level that is written gives its type, and `WorldLevel` refuses a key that it does not have.
  level: [Level] extends [never] ? Level : WorldLevel,
): Level;
/* @__NO_SIDE_EFFECTS__ */
export function platformerLevel(level: unknown): unknown {
  if (__GWEN_DEV__) checkLevel(level, "platformerLevel");
  return level;
}
