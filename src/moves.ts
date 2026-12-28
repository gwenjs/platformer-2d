// What the ready moves share. A game that uses none of them holds nothing of this file.

/** A ready move of the kit, on one hero. */
export interface PlatformerMove<Settings> {
  /** Write to one while the game runs: the next step reads it. */
  readonly settings: Settings;
  /** `true` when the move had the last step of the hero: for a picture or a sound. */
  readonly active: boolean;
}

// The priorities of the moves, all different: the order of the calls changes nothing. Under 0: a
// rule of the game, with no priority, goes before them. Ten apart: another one fits between two.
/** First: a ladder and a slide take each step, so a dash that waits for them would not start. */
export const DASH = -10;
/** What the player asks for with a key goes before a slide, and a ladder gives its own jump. */
export const LADDER = -20;
/** A slow fall leads nowhere, and the jump from a wall gives more than one more jump. */
export const WALL_SLIDE = -30;
/** Last: what else gives a jump does not spend one of these. */
export const DOUBLE_JUMP = -40;
