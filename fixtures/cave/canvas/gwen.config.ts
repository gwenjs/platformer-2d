import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";
import rendererCanvas from "@gwenjs/renderer-canvas/module";

/** The same game on one canvas, its score too: `@gwenjs/renderer-html` is not installed. */
export default defineConfig({
  mainScene: "Level",
  modules: [platformer({ modules: { renderer: rendererCanvas() } })],
});
