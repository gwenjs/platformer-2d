import { defineAction, defineInputContext } from "@gwenjs/input";

export const Move = defineAction("move", { type: "axis1d" });
export const Jump = defineAction("jump", { type: "button" });

export interface PlatformerControls {
  readonly left?: string;
  readonly right?: string;
  readonly jump?: readonly string[];
}

export const createPlatformerContext = (
  _controls: PlatformerControls = {},
): ReturnType<typeof defineInputContext<"controls">> =>
  defineInputContext("controls", { priority: 0, bindings: [] });
