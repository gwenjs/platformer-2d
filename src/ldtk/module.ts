import { defineGwenModule } from "@gwenjs/kit/module";
import type { LdtkOptions } from "./level.js";

export const ldtk = defineGwenModule<LdtkOptions>({
  meta: { name: "@gwenjs/platformer-2d/ldtk" },
  setup() {},
});
