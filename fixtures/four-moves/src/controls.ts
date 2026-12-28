import { bind, defineAction, defineInputContext, Keys } from "@gwenjs/input";

export const Dash = defineAction("dash", { type: "button" });
export const myControls = defineInputContext("my-controls", {
  priority: 0,
  bindings: [bind(Dash, Keys.X)],
});
