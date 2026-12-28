import type { HeroState, Look, LookSubject, PlatformerMovement } from "@gwenjs/platformer-2d";
import { useHeroSubject, useLadder } from "@gwenjs/platformer-2d";
import type * as Contract from "@gwenjs/schema";
import { describe, expectTypeOf, it } from "vitest";

declare const movement: PlatformerMovement;
/** A picture with these four clips. */
declare const four: Look<"idle" | "run" | "jump" | "fall">;
declare const three: Look<"idle" | "run" | "jump">;

describe("useHeroSubject", () => {
  it("fits a look with the four states", () => {
    const subject = useHeroSubject(movement, { w: 20, h: 40 });
    expectTypeOf(subject).toEqualTypeOf<LookSubject<HeroState>>();
    // The types of the contract, which a game cannot import itself.
    expectTypeOf<Look<HeroState>>().toEqualTypeOf<Contract.Look<HeroState>>();
    four(subject);
    // @ts-expect-error the look has no `fall`
    three(subject);
  });

  it("has a state for each move, under its name, that the look must know", () => {
    const climb = useLadder(movement);
    const subject = useHeroSubject(movement, { w: 20, h: 40, moves: { climb } });
    expectTypeOf(subject.state).toEqualTypeOf<HeroState | "climb">();
    // @ts-expect-error the look has no `climb`
    four(subject);
    // @ts-expect-error not a move
    useHeroSubject(movement, { w: 20, h: 40, moves: { climb: true } });
    // @ts-expect-error a hero has a size
    useHeroSubject(movement, { moves: { climb } });
  });
});
