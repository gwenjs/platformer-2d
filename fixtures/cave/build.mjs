import { gwen } from "@gwenjs/vite";
import { build } from "vite";

await build({
  configFile: false,
  plugins: gwen(),
  // Each picture is a file: the tests read which ones a level asks for.
  build: { assetsInlineLimit: 0 },
  logLevel: "warn",
});
