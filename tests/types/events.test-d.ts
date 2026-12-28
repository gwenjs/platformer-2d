import { emit, useHook } from "#gwen/core";
import type { EntityId } from "@gwenjs/schema";
import { describe, expectTypeOf, it } from "vitest";
import type {} from "@gwenjs/platformer-2d";

describe("the events of the kit in a game", () => {
  it("give their arguments to a listener with no cast", () => {
    useHook("platformer:jump", (hero, kind) => {
      expectTypeOf(hero).toEqualTypeOf<EntityId>();
      expectTypeOf(kind).toEqualTypeOf<"ground" | "air">();
    });
    useHook("platformer:land", (...args) => expectTypeOf(args).toEqualTypeOf<[EntityId]>());
    useHook("platformer:stomp", (...args) =>
      expectTypeOf(args).toEqualTypeOf<[EntityId, EntityId]>(),
    );
    useHook("platformer:hurt", (...args) =>
      expectTypeOf(args).toEqualTypeOf<[EntityId, EntityId]>(),
    );
    useHook("platformer:coin", (...args) =>
      expectTypeOf(args).toEqualTypeOf<[EntityId, EntityId]>(),
    );
  });

  it("refuse a name that does not exist and a wrong argument", () => {
    const hero = 1n as EntityId;
    // @ts-expect-error no such event
    useHook("platformer:jmp", () => undefined);
    // @ts-expect-error the ground or the air
    emit("platformer:jump", hero, "wall");
  });
});
