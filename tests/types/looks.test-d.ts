import type { HeroState, Look } from "@gwenjs/platformer-2d";
import type { PlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { useActorLook, usePlatformerLooks } from "@gwenjs/platformer-2d/looks";
import { box, defineSheet, image, sprite } from "@gwenjs/sprite";
import { describe, expectTypeOf, it } from "vitest";

const cell = { frames: [0] };
const sheet = { image: "/a.png", frame: [20, 20], columns: 1 } as const;
const knight = defineSheet({ ...sheet, clips: { idle: cell, run: cell, jump: cell, fall: cell } });
const lame = defineSheet({ ...sheet, clips: { idle: cell, run: cell, jump: cell } });

describe("usePlatformerLooks", () => {
  it("takes the looks of @gwenjs/sprite", () => {
    usePlatformerLooks({
      hero: sprite(knight),
      block: box({ color: "#5c4033" }),
      platform: image("/plank.png"),
      enemy: image("/slime.png"),
      coin: sprite(knight),
    });
    // Each actor is optional.
    usePlatformerLooks({});
    expectTypeOf<PlatformerLooks["hero"]>().toEqualTypeOf<Look<HeroState> | undefined>();
  });

  it("refuses a sheet with no clip for a state", () => {
    // @ts-expect-error the sheet has no `fall`
    usePlatformerLooks({ hero: sprite(lame) });
    usePlatformerLooks({ hero: sprite(lame, { fall: "jump" }) });
    // @ts-expect-error an enemy walks
    usePlatformerLooks({ enemy: sprite(knight) });
    usePlatformerLooks({ enemy: sprite(knight, { walk: "run" }) });
  });

  it("takes a function written by hand, and refuses an unknown actor", () => {
    usePlatformerLooks({ hero: ({ state }) => expectTypeOf(state).toEqualTypeOf<HeroState>() });
    // @ts-expect-error no such actor
    usePlatformerLooks({ player: sprite(knight) });
  });
});

describe("useActorLook", () => {
  const still = { state: "idle", facing: 1, w: 20, h: 40 } as const;
  const paint = { color: "#2a9d8f" } as const;

  it("takes the name of a look, and what it draws", () => {
    useActorLook("hero", still, paint);
    useActorLook("coin", still, { ...paint, round: true });
  });

  it("refuses an unknown name, and a state that this look does not draw", () => {
    // @ts-expect-error no such look
    useActorLook("boss", still, paint);
    // @ts-expect-error an enemy walks
    useActorLook("enemy", still, paint);
    // @ts-expect-error the box needs a colour
    useActorLook("hero", still, {});
  });
});
