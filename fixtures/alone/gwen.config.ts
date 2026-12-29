import { defineConfig } from "@gwenjs/app";
import physics2d from "@gwenjs/physics2d/module";

/** No key, no sound, no camera and no renderer: one scene for each part of the kit. */
export default defineConfig({ mainScene: "Demo", modules: [physics2d()] });
