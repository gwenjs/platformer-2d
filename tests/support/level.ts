import type { ActorDefinition } from "#gwen/actor";
import { defineActor, useEntityId, useTransform } from "#gwen/actor";
import { defineScene } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { useBoxCollider } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { Groups, usePlatformerLevel, usePlatformerMovement } from "../../src/index.js";
import type {
  BlockProps,
  HeroProps,
  PlatformerActors,
  PlatformerLevel,
  PlatformerMovement,
} from "../../src/index.js";
import { HERO } from "./hero.js";
import type { World } from "./world.js";

/** One actor that the level made: where, and what it got. */
export interface Made<Props> {
  readonly id: EntityId;
  readonly at: readonly [x: number, y: number];
  readonly props: Props;
}

/** An actor that does nothing but keep what it gets. */
export function recorder<Props>(
  name: string,
  setup: (props: Props) => void = () => undefined,
): { readonly actor: ActorDefinition<Props, unknown>; readonly made: Made<Props>[] } {
  const made: Made<Props>[] = [];
  const actor = defineActor(`test:${name}`, (props: Props) => {
    const { x, y } = useTransform().worldRaw;
    made.push({ id: useEntityId(), at: [x, y], props });
    setup(props);
    return {};
  });
  return { actor, made };
}

/** The same, for an actor that takes no props. */
export function plain(name: string): {
  readonly actor: ActorDefinition<void, unknown>;
  readonly made: Made<undefined>[];
} {
  const made: Made<undefined>[] = [];
  const actor = defineActor(`test:${name}`, () => {
    const { x, y } = useTransform().worldRaw;
    made.push({ id: useEntityId(), at: [x, y], props: undefined });
    return {};
  });
  return { actor, made };
}

/** The small actors of the tests: a hero that a test moves, and solid blocks. */
export function levelActors() {
  const hold = { x: 0, jump: false };
  let held = false;
  const movements: PlatformerMovement[] = [];
  const hero = recorder<HeroProps>("hero", (props) => {
    movements.push(
      usePlatformerMovement({
        ...props,
        intent: () => {
          const jumpPressed = hold.jump && !held;
          held = hold.jump;
          return { x: hold.x, jumpPressed, jumpHeld: hold.jump };
        },
      }),
    );
    useBoxCollider({ ...HERO, group: Groups.hero });
  });
  const block = recorder<BlockProps>("block", ({ boxes }) => {
    for (const box of boxes) useBoxCollider({ ...box, group: Groups.ground });
  });
  return { hold, movements, hero, block };
}

/** Enters a scene that holds a level. `beside` is the rest of its factory. */
export async function enterLevel(
  world: World,
  level: PlatformerLevel,
  actors: PlatformerActors,
  beside: { before?: () => void; after?: () => void } = {},
): Promise<void> {
  const Level = defineScene("Level", () => {
    beside.before?.();
    usePlatformerLevel(level, actors);
    beside.after?.();
  });
  await startScenes(world.engine, (registry) => registry.register(Level), "Level");
}
