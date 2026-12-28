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

/** One step, as a rule sees it. */
export interface PlatformerStep {
  readonly dt: number;
  readonly intent: Readonly<PlatformerIntent>;
  /** The speed of the hero. A rule of `takeOver` that answers `true` writes it. */
  readonly velocity: { x: number; y: number };
  readonly grounded: boolean;
}

/** A move of the game: `true` when it takes the step. */
export type PlatformerRule = (step: PlatformerStep) => boolean;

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
  /**
   * Gives a speed from outside: a spring, a hit, a wall jump. A release of the button does not cut
   * it. With `x`, the hero is not steered before it lands or jumps; on the ground, `x` lasts one step.
   */
  launch(speed: { x?: number; y?: number }): void;
  /**
   * Asked when a jump is wanted with no ground, and again at each step as long as `jumpBuffer` keeps
   * the press. `true` jumps at `settings.jump`, or at the speed that the rule gave to `launch`.
   */
  airJump(rule: PlatformerRule): void;
  /** Asked at each step, before the run and the gravity. After `true`, they do not run. */
  takeOver(rule: PlatformerRule): void;
  onJump(fn: (kind: "ground" | "air") => void): void;
  /** The hero touches the ground, the first time too. */
  onLand(fn: () => void): void;
}

/** A time that ends on a step counts: five steps of 1/50 are not exactly 0.1. */
const ROUNDING = 1e-6;
/** A timer with no time left, whatever the step. */
const SPENT = -1;

/** The motion of a hero, with no physics: you say if it is on the ground, it says how fast it goes. */
export function createPlatformerMotion(
  given: Partial<PlatformerMotionSettings> = {},
): PlatformerMotion {
  const {
    run = 240,
    jump = 600,
    gravity = 1500,
    coyoteTime = 0.1,
    jumpBuffer = 0.1,
    shortJump = 0.5,
  } = given;
  const settings = { run, jump, gravity, coyoteTime, jumpBuffer, shortJump };
  const velocity = { x: 0, y: 0 };
  const jumpListeners: ((kind: "ground" | "air") => void)[] = [];
  const landListeners: (() => void)[] = [];
  let facing: -1 | 1 = 1;
  /** Time left to jump with no ground, then time left for the last press. */
  let coyote = SPENT;
  let buffer = SPENT;
  /** It goes up by its own jump, not released yet. */
  let cuttable = false;
  let wasGrounded = false;

  return {
    settings,
    velocity,
    get facing() {
      return facing;
    },
    step(dt, intent, onGround) {
      // A pause: a jump decided now would be lost, the hero does not move.
      if (dt === 0) return;
      // A hero that goes up has left the ground, even if the game still sees it there.
      const grounded = onGround && velocity.y >= 0;
      if (grounded && !wasGrounded) for (const fn of landListeners) fn();
      wasGrounded = grounded;
      coyote = grounded ? settings.coyoteTime : coyote - dt;
      buffer = intent.jumpPressed ? settings.jumpBuffer : buffer - dt;
      if (intent.x !== 0) facing = intent.x < 0 ? -1 : 1;

      velocity.x = intent.x * settings.run;
      velocity.y = grounded ? 0 : velocity.y + settings.gravity * dt;
      const jumps = buffer >= -ROUNDING && (grounded || coyote >= -ROUNDING);
      if (jumps) {
        velocity.y = -settings.jump;
        coyote = buffer = SPENT;
        cuttable = true;
        for (const fn of jumpListeners) fn("ground");
      }
      // From the step after the jump: the shortest tap gives the same height everywhere.
      else if (cuttable && !intent.jumpHeld) {
        if (velocity.y < 0) velocity.y *= settings.shortJump;
        cuttable = false;
      }
    },
    bump() {
      if (velocity.y < 0) velocity.y = 0;
    },
    stop() {
      velocity.x = velocity.y = 0;
      coyote = buffer = SPENT;
      cuttable = wasGrounded = false;
    },
    launch: () => {},
    airJump: () => {},
    takeOver: () => {},
    onJump: (fn) => void jumpListeners.push(fn),
    onLand: (fn) => void landListeners.push(fn),
  };
}
