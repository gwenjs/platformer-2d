import type { PlatformerLevel } from "@gwenjs/platformer-2d";

export const attic: PlatformerLevel = {
  hero: { at: [50, 80] },
  blocks: [{ at: [0, 120], w: 1000, h: 40 }],
};
/** On the right of the first one: the scene has two levels, and two heroes. */
export const loft: PlatformerLevel = {
  hero: { at: [1050, 80] },
  blocks: [{ at: [1000, 120], w: 900, h: 40 }],
};
