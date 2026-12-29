import { defineConfig } from "@gwenjs/app";
import physics2d from "@gwenjs/physics2d/module";
import rendererHtml from "@gwenjs/renderer-html/module";

/** The keys, the sounds and the camera are the ones of `src/parts/`: no package of GWEN for them. */
export default defineConfig({ mainScene: "Level", modules: [physics2d(), rendererHtml()] });
