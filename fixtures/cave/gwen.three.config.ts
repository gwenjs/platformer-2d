import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";
import rendererHtml from "@gwenjs/renderer-html/module";
import three from "@gwenjs/renderer-three/module";

/** The same game on three.js. Its score stays on HTML. */
export default defineConfig({
  mainScene: "Level",
  modules: [platformer({ modules: { renderer: three({ clearColor: 0xffffff }) } }), rendererHtml()],
  contracts: { visual: "@gwenjs/renderer-three" },
});
