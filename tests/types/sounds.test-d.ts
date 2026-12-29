import { usePlatformerSounds } from "@gwenjs/platformer-2d";
import type { Playable } from "@gwenjs/platformer-2d";
import { describe, expectTypeOf, it } from "vitest";

describe("usePlatformerSounds", () => {
  it("takes the sounds of any library", () => {
    // `@gwenjs/audio` gives nothing back, Howler a number, the browser a promise.
    expectTypeOf<{ play(): void; stop(): void }>().toExtend<Playable>();
    expectTypeOf<{ play(sprite?: string | number): number }>().toExtend<Playable>();
    expectTypeOf<HTMLAudioElement>().toExtend<Playable>();
  });

  it("refuses a file name, a sound that wants more, and an event that does not exist", () => {
    // @ts-expect-error a name does not play
    usePlatformerSounds({ jump: "jump.wav" });
    expectTypeOf<{ play(key: string): void }>().not.toExtend<Playable>();
    // @ts-expect-error no such event
    usePlatformerSounds({ jmp: { play: () => undefined } });
  });
});
