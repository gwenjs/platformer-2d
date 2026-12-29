import { defineConfig } from "@gwenjs/app";
import input from "@gwenjs/input/module";
import platformer from "@gwenjs/platformer-2d/module";
import { myControls } from "./src/controls";

/** The keys of the kit, and beside them the ones of this game. */
export default defineConfig({
  mainScene: "Level",
  modules: [platformer(), input({ contexts: { "my-controls": myControls } })],
});
