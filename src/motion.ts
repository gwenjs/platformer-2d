// The feel of a platformer hero: numbers in, a wanted velocity out. No import: no engine, no
// physics, no input. +y is down.

/** What moves the hero at this step: a player, an AI, a replay, a cutscene. */
export interface PlatformerIntent {
  /** From -1, left, to 1, right. */
  x: number;
  /** `true` at the step of the press only. */
  jumpPressed: boolean;
  jumpHeld: boolean;
}

/** Speeds in world units per second, times in seconds. Write to one: the next step reads it. */
export interface PlatformerMotionSettings {
  /** Speed of the run. */
  run: number;
  /** Upward speed at the start of a jump. For a height `h`: `Math.sqrt(2 * gravity * h)`. */
  jump: number;
  /** What pulls the hero down, in world units per second squared. */
  gravity: number;
  /** A jump still works this long after the hero left the ground. */
  coyoteTime: number;
  /** A press this long before the landing still jumps. */
  jumpBuffer: number;
  /** Part of the upward speed kept when the jump is released early. 1: every jump is full. */
  shortJump: number;
}

/** The motion of one hero. Made by {@link createPlatformerMotion}. */
export interface PlatformerMotion {
  readonly settings: PlatformerMotionSettings;
  readonly velocity: { x: number; y: number };
  readonly facing: -1 | 1;
  /** Runs one step. After it, move the hero by `velocity * dt`, with the collisions you have. */
  step(dt: number, intent: Readonly<PlatformerIntent>, onGround: boolean): void;
  /** The hero hit a ceiling: the rise stops. */
  bump(): void;
  /** The hero is somewhere else: no speed, and no jump under way. */
  stop(): void;
  onJump(fn: (kind: "ground" | "air") => void): void;
  /** The hero touches the ground, the first time too. */
  onLand(fn: () => void): void;
}

/** The motion of a hero, with no physics: you say if it is on the ground, it says how fast it goes. */
export function createPlatformerMotion(
  given: Partial<PlatformerMotionSettings> = {},
): PlatformerMotion {
  return {
    settings: { run: 0, jump: 0, gravity: 0, coyoteTime: 0, jumpBuffer: 0, shortJump: 0, ...given },
    velocity: { x: 0, y: 0 },
    facing: 1,
    step: () => undefined,
    bump: () => undefined,
    stop: () => undefined,
    onJump: () => undefined,
    onLand: () => undefined,
  };
}
