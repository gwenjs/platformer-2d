import type { PlatformerIntent, PlatformerMovement } from "@gwenjs/platformer-2d";
import { usePlatformerMovement } from "@gwenjs/platformer-2d";
import { describe, expectTypeOf, it } from "vitest";

const intent = (): PlatformerIntent => ({ x: 0, jumpPressed: false, jumpHeld: false });

describe("usePlatformerMovement", () => {
  it("wants an intent", () => {
    expectTypeOf(usePlatformerMovement({ intent, run: 300 })).toEqualTypeOf<PlatformerMovement>();
    // @ts-expect-error `intent` is not given
    usePlatformerMovement({ run: 300 });
    // @ts-expect-error nothing is given
    usePlatformerMovement();
  });
});
