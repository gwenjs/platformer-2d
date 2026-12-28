// For `gwen.config.ts`: it runs in the build. The game imports its levels, and nothing of this.
export { ldtk as default } from "./ldtk/module.js";
export type { LdtkEntity, LdtkLevel, LdtkOptions } from "./ldtk/level.js";
