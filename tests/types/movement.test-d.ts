import type { PlatformerIntent, PlatformerMovement } from "@gwenjs/platformer-2d";
import { useDash, usePlatformerMovement } from "@gwenjs/platformer-2d";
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

describe("useDash", () => {
  it("wants its button", () => {
    const movement = usePlatformerMovement({ intent });
    useDash(movement, { pressed: () => true, speed: 900 });
    // @ts-expect-error `pressed` is not given
    useDash(movement, { speed: 900 });
    // @ts-expect-error nothing is given
    useDash(movement);
  });
});
