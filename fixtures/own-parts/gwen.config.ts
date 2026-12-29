import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";

/** The keys, the sounds and the camera are the ones of `src/parts/`: no package of GWEN for them. */
export default defineConfig({
  mainScene: "Level",
  modules: [platformer({ modules: { input: false, camera: false } })],
});
