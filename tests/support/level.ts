import type { ActorDefinition } from "#gwen/actor";
import { defineActor, useEntityId, useTransform } from "#gwen/actor";
import { defineScene, useScenes } from "#gwen/scene";
import { startScenes } from "@gwenjs/core/testing";
import { useBoxCollider } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";
import { Groups, usePlatformerLevel, usePlatformerMovement } from "../../src/index.js";
import type {
  BlockProps,
  HeroProps,
  PlacedLevel,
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
  /** Its turn among all the actors of the test file. */
  readonly turn: number;
}
let turns = 0;

/** An actor that does nothing but keep what it gets. */
export function recorder<Props>(
  name: string,
  setup: (props: Props) => void = () => undefined,
): { readonly actor: ActorDefinition<Props, unknown>; readonly made: Made<Props>[] } {
  const made: Made<Props>[] = [];
  const actor = defineActor(`test:${name}`, (props: Props) => {
    const { x, y } = useTransform().worldRaw;
    made.push({ id: useEntityId(), at: [x, y], props, turn: (turns += 1) });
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
    made.push({ id: useEntityId(), at: [x, y], props: undefined, turn: (turns += 1) });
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

/**
 * Enters the scene `Level` that holds a level, beside an empty scene `Other`. `beside` is the rest
 * of its factory. Gives the call that changes scene.
 */
export async function enterLevel<Level extends PlatformerLevel>(
  world: World,
  level: Level,
  actors: Parameters<typeof usePlatformerLevel<Level>>[1],
  beside: { before?: () => void; after?: (placed: PlacedLevel) => void } = {},
): Promise<(scene: "Level" | "Other") => Promise<unknown>> {
  const Level = defineScene("Level", () => {
    beside.before?.();
    const placed = usePlatformerLevel(level, actors);
    beside.after?.(placed);
  });
  const Other = defineScene("Other", () => undefined);
  await startScenes(
    world.engine,
    (registry) => {
      registry.register(Level);
      registry.register(Other);
    },
    "Level",
  );
  const scenes = world.engine.run(() => useScenes());
  return (scene) => scenes.replace(scene);
}
