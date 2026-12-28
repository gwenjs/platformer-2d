/** A second file that makes a world. */
import { defineWorld } from "../../src/world.js";

const levels = { cave: { hero: { at: [0, 0] }, blocks: [] } };
export const worldOf = (start: string) => defineWorld({ start, levels, doors: [] });
