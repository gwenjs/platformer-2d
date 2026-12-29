import { defineConfig } from "@gwenjs/app";
import platformer from "@gwenjs/platformer-2d/module";

export default defineConfig({ mainScene: "Level", modules: [platformer()] });
