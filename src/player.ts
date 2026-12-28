// What a person plays with: the entry that needs `@gwenjs/input`.
// `gwen.config.ts` imports it: nothing here may import a contract of a renderer, such as `#gwen/visual`.
export { Climb, createPlatformerContext, Jump, Move } from "./controls.js";
export type { PlatformerControls } from "./controls.js";
export { usePlayerIntent } from "./player-intent.js";
