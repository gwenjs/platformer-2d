import { defineConfig } from "@gwenjs/app";
import assets from "@gwenjs/assets/module";
import audio from "@gwenjs/audio/module";
import camera2d from "@gwenjs/camera2d/module";
import { Keys } from "@gwenjs/input";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";
import rendererHtml from "@gwenjs/renderer-html/module";

const controls = createPlatformerContext({ left: Keys.A, right: Keys.D, jump: [Keys.W] });

/** The same game with the plugins of GWEN for its keys, its sounds and its camera. */
export default defineConfig({
  mainScene: "Level",
  modules: [
    physics2d(),
    rendererHtml(),
    camera2d(),
    assets(),
    audio(),
    input({ contexts: { "platformer:controls": controls } }),
  ],
});
