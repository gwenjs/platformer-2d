import { defineConfig } from "@gwenjs/app";
import input from "@gwenjs/input/module";
import platformer from "@gwenjs/platformer-2d/module";
import { myControls } from "./src/controls";

export default defineConfig({
  mainScene: "Level",
  modules: [platformer(), input({ contexts: { "my-controls": myControls } })],
});
