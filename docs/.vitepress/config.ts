import { defineConfig } from "vitepress";

export default defineConfig({
  title: "@gwenjs/platformer-2d",
  description: "2D platformer kit for GWEN",
  base: "/platformer-2d/",
  locales: {
    root: { label: "English", lang: "en" },
    fr: { label: "Français", lang: "fr", link: "/fr/" },
  },
});
