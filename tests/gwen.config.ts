// The project of the WASM tests: `gwen()` links `#gwen/visual` as in the build of a game.
import { defineConfig } from "@gwenjs/app";
import { defineGwenModule } from "@gwenjs/kit/module";
import physics2d from "@gwenjs/physics2d/module";

/** A renderer that keeps what it is asked to draw. */
const recorder = defineGwenModule({
  meta: { name: "test-renderer" },
  implements: { visual: "/support/renderer.ts" },
  setup: () => undefined,
});

export default defineConfig({ modules: [physics2d(), recorder()] });
