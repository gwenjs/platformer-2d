import { defineConfig } from "@gwenjs/app";
import camera2d from "@gwenjs/camera2d/module";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";
import rendererHtml from "@gwenjs/renderer-html/module";

export default defineConfig({
  // The scene that starts: src/scenes/Level.ts
  mainScene: "Level",
  modules: [
    physics2d(),
    camera2d(),
    rendererHtml(),
    // The arrows run, and the space bar jumps.
    input({ contexts: { "platformer:controls": createPlatformerContext() } }),
  ],
});
