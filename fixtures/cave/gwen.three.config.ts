import { defineConfig } from "@gwenjs/app";
import camera2d from "@gwenjs/camera2d/module";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";
import rendererHtml from "@gwenjs/renderer-html/module";
import rendererThree from "@gwenjs/renderer-three/module";

/** The same game on three.js. Its score stays on HTML. */
export default defineConfig({
  mainScene: "Level",
  modules: [
    physics2d(),
    camera2d(),
    rendererHtml(),
    rendererThree({ clearColor: 0xffffff }),
    input({ contexts: { "platformer:controls": createPlatformerContext() } }),
  ],
  contracts: { visual: "@gwenjs/renderer-three" },
});
