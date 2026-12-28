/** A second file that makes a world. The end of its address, from the `@`, is the one of `third@2.ts`. */
import { defineWorld } from "../../src/world.js";

const levels = { cave: { hero: { at: [0, 0] }, blocks: [] } };
export const worldOf = (start: string) => defineWorld({ start, levels, doors: [] });
