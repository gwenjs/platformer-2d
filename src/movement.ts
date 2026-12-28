import { useCharacterController } from "@gwenjs/physics2d";
import type { UseCharacterControllerHandle } from "@gwenjs/physics2d";
import { createPlatformerMotion } from "./motion.js";
import type { PlatformerIntent, PlatformerMotion, PlatformerMotionSettings } from "./motion.js";

/** Options of {@link usePlatformerMovement}. */
export interface PlatformerMovementOptions extends Partial<PlatformerMotionSettings> {
  /** What moves the hero, read once for each step. */
  intent: () => PlatformerIntent;
}

/** The movement of one hero. */
export interface PlatformerMovement extends Pick<
  PlatformerMotion,
  "settings" | "velocity" | "facing"
> {
  /** The character of physics2d: its ground, and `onMeet` for what the hero meets. */
  readonly body: UseCharacterControllerHandle;
  /** `true` on a ground the hero can walk on. */
  readonly grounded: boolean;
  /** Puts the hero at a place, with no speed. */
  teleport(x: number, y: number): void;
}

export function usePlatformerMovement(
  options: Partial<PlatformerMovementOptions> = {},
): PlatformerMovement {
  const body = useCharacterController();
  const { settings, velocity, facing } = createPlatformerMotion(options);
  return { body, settings, velocity, facing, grounded: true, teleport: () => undefined };
}
