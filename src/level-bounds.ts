import type { PlacedLevel, PlatformerLevel } from "./level-data.js";

/** The box around all that a level holds, the ways of its platforms and its enemies too. */
export function levelBounds(level: PlatformerLevel): PlacedLevel["bounds"] {
  const { hero, blocks, platforms = [], enemies = [], coins = [], respawns = [] } = level;
  let [left = 0, top = 0] = hero.at;
  let [right, bottom] = [left, top];
  const add = ([x = 0, y = 0]: readonly number[], w = 0, h = 0): void => {
    left = Math.min(left, x - w / 2);
    right = Math.max(right, x + w / 2);
    top = Math.min(top, y - h / 2);
    bottom = Math.max(bottom, y + h / 2);
  };
  for (const { at, w, h } of blocks) add(at, w, h);
  for (const at of [...coins, ...respawns.map((point) => point.at)]) add(at);
  // A level does not know the size of an enemy: this reads its centre.
  const movers = [...platforms, ...enemies.map((enemy) => ({ ...enemy, w: 0, h: 0 }))];
  for (const { at, w, h, from, to, vertical } of movers) {
    const [x = 0, y = 0] = at;
    add(at, w, h);
    for (const end of [from, to]) add(vertical ? [x, end] : [end, y], w, h);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/**
 * Higher than any hero goes. It is a number, and not `Infinity`: a camera adds `y` and `height` to
 * have the bottom, which would not be a number.
 */
const SKY = 1_000_000;
/** The same box with no top. The kit does not know the size of a hero, nor how high its moves take it. */
export function openTop({ y, height, ...sides }: PlacedLevel["bounds"]): PlacedLevel["bounds"] {
  return { ...sides, y: y - SKY, height: height + SKY };
}
