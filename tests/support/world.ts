/** A real engine on the WASM of physics2d. +y is down, 50 world units are a metre. */
import type { GwenEngine } from "#gwen/core";
import { defineActor, useActor, useEntityId } from "#gwen/actor";
import { createRealEngine } from "@gwenjs/core/testing";
import type { RealEngineHandle } from "@gwenjs/core/testing";
import { Physics2DPlugin, useBoxCollider, useStaticBody } from "@gwenjs/physics2d";
import type { Physics2DConfig, PhysicsGroup } from "@gwenjs/physics2d";
import type { EntityId } from "@gwenjs/schema";

const handles: RealEngineHandle[] = [];
let count = 0;

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly group: PhysicsGroup;
}

export interface World {
  readonly engine: GwenEngine;
  /** Runs `frames` frames, of one step each. */
  advance(frames: number): Promise<void>;
  /** Spawns one actor made by `setup`, at a place. */
  spawn(x: number, y: number, setup: () => void): Promise<EntityId>;
  /** Spawns a box that does not move. */
  block(box: Box): Promise<EntityId>;
  at(id: EntityId): { readonly x: number; readonly y: number };
}

/** `options`: the ones of physics2d. */
export async function openWorld(
  physicsHz = 60,
  maxEntities = 64,
  options: Physics2DConfig = {},
): Promise<World> {
  const handle = await createRealEngine({ variant: "physics2d", maxEntities, physicsHz });
  handles.push(handle);
  const { engine } = handle;
  await engine.use(Physics2DPlugin({ ...options, maxEntities }));
  const physics = engine.inject("physics2d");
  const spawn = async (x: number, y: number, setup: () => void): Promise<EntityId> => {
    count += 1;
    let id: EntityId | undefined;
    const Actor = defineActor(`test:actor-${count}`, () => {
      id = useEntityId();
      setup();
      return {};
    });
    await engine.use(Actor.plugin);
    engine.run(() => useActor(Actor).spawn({ at: [x, y] }));
    if (id === undefined) throw new Error("the actor did not start");
    return id;
  };
  return {
    engine,
    spawn,
    advance: (frames) => handle.advance(frames, 1 / physicsHz),
    block: ({ x, y, w, h, group }) =>
      spawn(x, y, () => {
        useStaticBody();
        useBoxCollider({ w, h, group });
      }),
    at(id) {
      const pose = physics.getPosition(id);
      if (pose === undefined || pose === null) throw new Error("no body");
      return { x: pose.x, y: pose.y };
    },
  };
}

/** Stops every engine opened since the last call. Run it in `afterEach`. */
export async function closeWorlds(): Promise<void> {
  for (const handle of handles.splice(0)) await handle.dispose();
}
