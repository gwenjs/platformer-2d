import { defineConfig } from "@gwenjs/app";
import ldtk from "@gwenjs/platformer-2d/ldtk";
import platformer from "@gwenjs/platformer-2d/module";

export default defineConfig({
  mainScene: "Level",
  modules: [
    platformer(),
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
  ],
});
