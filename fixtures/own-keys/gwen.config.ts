import { defineConfig } from "@gwenjs/app";
import physics2d from "@gwenjs/physics2d/module";

export default defineConfig({ mainScene: "Level", modules: [physics2d()] });
