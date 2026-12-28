// For `gwen.config.ts`: it runs in the build. The game imports its levels, and nothing of this.
export { ldtk as default } from "./ldtk/module.js";
/**
 * The names in the projects of the game: the module fills it, in `.gwen/types`. A wrong name in
 * `gwen.config.ts` is then a type error.
 */
export interface LdtkNames {}
export type { LdtkEntity, LdtkLevel, LdtkOptions } from "./ldtk/level.js";
