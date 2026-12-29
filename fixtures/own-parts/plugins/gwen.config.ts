import { defineConfig } from "@gwenjs/app";
import assets from "@gwenjs/assets/module";
import audio from "@gwenjs/audio/module";
import platformer from "@gwenjs/platformer-2d/module";

/** The same game with the plugins of GWEN for its keys, its sounds and its camera. */
export default defineConfig({
  mainScene: "Level",
  modules: [
    platformer({ controls: { left: "KeyA", right: "KeyD", jump: ["KeyW"] } }),
    assets(),
    audio(),
  ],
});
