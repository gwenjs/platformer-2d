import { bind, Composite, defineAction, defineInputContext, Keys } from "@gwenjs/input";
import type { KeyCode } from "@gwenjs/input";

/** Left and right, from -1 to 1. A game that defines `platformer:move` has the same action. */
export const Move = /* @__PURE__ */ defineAction("platformer:move", { type: "axis1d" });
/** The jump. A game that defines `platformer:jump` has the same action. */
export const Jump = /* @__PURE__ */ defineAction("platformer:jump", { type: "button" });

/**
 * Up and down, from -1, up, to 1, down. Only a ladder of the kit reads it. A game that defines
 * `platformer:climb` has the same action.
 */
export const Climb = /* @__PURE__ */ defineAction("platformer:climb", { type: "axis1d" });

/** The keys of the hero. */
export interface PlatformerControls {
  /** Default: the left arrow. */
  readonly left?: KeyCode;
  /** Default: the right arrow. */
  readonly right?: KeyCode;
  /** Up a ladder. Default: the up arrow. */
  readonly up?: KeyCode;
  /** Down a ladder. Default: the down arrow. */
  readonly down?: KeyCode;
  /** Default: the space bar and the up arrow. With `[]`, no key jumps. */
  readonly jump?: readonly KeyCode[];
}

/**
 * The input context `platformer:controls`: the keys of `Move`, `Jump` and `Climb`. Give it to
 * `input({ contexts })` under this name.
 */
export function createPlatformerContext(
  controls: PlatformerControls = {},
): ReturnType<typeof defineInputContext<"platformer:controls">> {
  const {
    left = Keys.ArrowLeft,
    right = Keys.ArrowRight,
    up = Keys.ArrowUp,
    down = Keys.ArrowDown,
    jump = [Keys.Space, Keys.ArrowUp],
  } = controls;
  return defineInputContext("platformer:controls", {
    priority: 0,
    bindings: [
      bind(Move, Composite({ negative: left, positive: right })),
      bind(Climb, Composite({ negative: up, positive: down })),
      ...jump.map((key) => bind(Jump, key)),
    ],
  });
}
