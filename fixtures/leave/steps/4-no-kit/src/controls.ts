import { bind, Composite, defineAction, defineInputContext, Keys } from "@gwenjs/input";

export const Move = defineAction("game:move", { type: "axis1d" });
export const Jump = defineAction("game:jump", { type: "button" });

export const controls = defineInputContext("game:controls", {
  priority: 0,
  bindings: [
    bind(Move, Composite({ negative: Keys.ArrowLeft, positive: Keys.ArrowRight })),
    bind(Jump, Keys.Space),
  ],
});
