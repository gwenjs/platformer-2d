import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";

/** The same game in one line, with a lower gravity and another key. `@gwenjs/camera2d` is not installed. */
export default defineConfig({
  mainScene: "Level",
  modules: [platformer({ gravity: 500, controls: { jump: ["KeyW"] }, modules: { camera: false } })],
});
