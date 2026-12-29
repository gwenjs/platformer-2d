import { defineGwenModule } from "@gwenjs/kit/module";
import platformer from "@gwenjs/platformer-2d/module";
import type { PlatformerOptions } from "@gwenjs/platformer-2d/module";
import { describe, it } from "vitest";

const three = defineGwenModule({ meta: { name: "three" }, setup: () => undefined });

describe("platformer()", () => {
  it("knows its settings and its keys, and none is needed", () => {
    platformer();
    const options: PlatformerOptions = { gravity: 900 };
    platformer(options);
    platformer({ gravity: 900, run: 300, controls: { jump: ["KeyW"] } });
    // @ts-expect-error the name is wrong
    platformer({ gravty: 900 });
    // @ts-expect-error a number is wanted
    platformer({ gravity: "high" });
    // @ts-expect-error a list of keys is wanted
    platformer({ controls: { jump: "KeyW" } });
    // @ts-expect-error there is no such key
    platformer({ controls: { left: "KeyWW" } });
  });

  it("knows its slots, and the options of each one", () => {
    platformer({ modules: { input: false, camera: false, renderer: false } });
    platformer({ modules: { physics2d: { gravity: { y: 490 } }, renderer: three() } });
    // @ts-expect-error the kit needs its physics
    platformer({ modules: { physics2d: false } });
    // @ts-expect-error the name of the slot is wrong
    platformer({ modules: { inputs: false } });
    // @ts-expect-error the option of physics2d is wrong
    platformer({ modules: { physics2d: { gravty: 1 } } });
  });
});
