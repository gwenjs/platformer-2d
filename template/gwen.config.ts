import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";

export default defineConfig({
  // The scene that starts: src/scenes/Level.ts
  mainScene: "Level",
  // The physics, the camera, the renderer and the keys: the arrows run, and the space bar jumps.
  modules: [platformer()],
});
