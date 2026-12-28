import { defineConfig } from "@gwenjs/app";
import camera2d from "@gwenjs/camera2d/module";
import input from "@gwenjs/input/module";
import physics2d from "@gwenjs/physics2d/module";
import ldtk from "@gwenjs/platformer-2d/ldtk";
import { createPlatformerContext } from "@gwenjs/platformer-2d/controls";
import rendererHtml from "@gwenjs/renderer-html/module";

export default defineConfig({
  mainScene: "Level",
  modules: [
    physics2d(),
    camera2d(),
    rendererHtml(),
    ldtk({
      scale: 2,
      solid: ["dirt", "stone"],
      entities: {
        Player: "hero",
        Chest: "coins",
        Door: "places",
        Mob: { as: "enemies", path: "patrol", speed: 60 },
      },
      levels: ["Cave", "Bottom"],
    }),
    input({ contexts: { "platformer:controls": createPlatformerContext() } }),
  ],
});
