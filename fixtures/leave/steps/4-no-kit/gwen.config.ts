import { defineConfig } from "@gwenjs/app";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import rendererHtml from "@gwenjs/renderer-html/module";
import { controls } from "./src/controls";

export default defineConfig({
  mainScene: "Level",
  modules: [physics2d(), rendererHtml(), input({ contexts: { "game:controls": controls } })],
});
