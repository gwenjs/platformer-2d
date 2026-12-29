import { PlatformerPlugin } from "@gwenjs/platformer-2d";
import { describe, it } from "vitest";

describe("PlatformerPlugin", () => {
  it("knows the settings of a hero, and none is needed", () => {
    PlatformerPlugin();
    PlatformerPlugin({ gravity: 900, run: 300 });
    // @ts-expect-error the name is wrong
    PlatformerPlugin({ gravty: 900 });
    // @ts-expect-error a number is wanted
    PlatformerPlugin({ gravity: "high" });
  });
});
