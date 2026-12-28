// Where to put a hero that is inside a block, or under its level. No import of an engine: numbers only.
import { levelBounds } from "./level-bounds.js";
import type { PlatformerLevel } from "./level-data.js";

/** `[x, y]`, in world units. */
export type Place = readonly number[];

/** How far a hero goes from its centre, on each side. */
export interface Reach {
  readonly left: number;
  readonly right: number;
  readonly up: number;
  readonly down: number;
}

/**
 * Where a hero of this size is free: at its place, or at the nearest one beside a block, or at its
 * start when that is nearer. `block` is the one that it was in. One that falls under the level falls
 * for ever: it goes back to its start, and `fell` is true. A game may have its own floor there.
 */
export function freePlace(
  level: PlatformerLevel,
  { at, reach, falls }: { readonly at: Place; readonly reach: Reach; readonly falls: boolean },
): { readonly at: Place; readonly block?: number; readonly fell?: boolean } {
  const { left, right, up, down } = reach;
  // A hero that touches a block is not inside: one part in a hundred is for the rounding.
  const [slackX, slackY] = [(left + right) / 100, (up + down) / 100];
  const inside = ([x = 0, y = 0]: Place): number =>
    level.blocks.findIndex(({ at: [blockX = 0, blockY = 0], w, h }) => {
      const [dx, dy] = [x - blockX, y - blockY];
      return (
        dx + right - slackX > -w / 2 &&
        dx - left + slackX < w / 2 &&
        dy + down - slackY > -h / 2 &&
        dy - up + slackY < h / 2
      );
    });
  const [x = 0, y = 0] = at;
  const bounds = levelBounds(level);
  if (falls && y - up > bounds.y + bounds.height) return { at: level.hero.at, fell: true };
  const block = inside(at);
  if (block < 0) return { at };
  const far = ([toX = 0, toY = 0]: Place): number => Math.hypot(toX - x, toY - y);
  const beside = level.blocks
    .flatMap(({ at: [blockX = 0, blockY = 0], w, h }): Place[] => [
      [blockX - w / 2 - right, y],
      [blockX + w / 2 + left, y],
      [x, blockY - h / 2 - down],
      [x, blockY + h / 2 + up],
    ])
    // Out of the level, on a side or under it, the hero falls for ever.
    .filter(([toX = 0]) => toX >= bounds.x && toX <= bounds.x + bounds.width)
    .filter(([, toY = 0]) => toY + down <= bounds.y + bounds.height)
    .sort((a, b) => far(a) - far(b))
    .find((place) => inside(place) < 0);
  const start = level.hero.at;
  return { at: beside && far(beside) < far(start) ? beside : start, block };
}
