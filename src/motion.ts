// The feel of a platformer hero: numbers in, a wanted velocity out. No import: no engine, no
// physics, no input. +y is down.

/** What moves the hero at this step: a player, an AI, a replay, a cutscene. */
export interface PlatformerIntent {
  /** From -1, left, to 1, right. */
  x: number;
  /** `true` at the step of the press only. */
  jumpPressed: boolean;
  jumpHeld: boolean;
  /** From -1, up, to 1, down: the sign of the world. Default 0. Only a ladder reads it. */
  y?: number;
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
   * it. With `x`, the hero is not steered before it lands or jumps; on the ground, `x` with no
   * upward `y` lasts one step.
   */
  launch(speed: { x?: number; y?: number }): void;
  /**
   * Asked when a jump is wanted with no ground, and again at each step as long as `jumpBuffer` keeps
   * the press. `true` jumps at `settings.jump`, or at the speed that the rule gave to `launch`.
   * @param priority - The highest is asked first, whatever the order of the calls. Default 0. At
   * the same one, the first added is asked first.
   */
  airJump(rule: PlatformerRule, priority?: number): void;
  /**
   * Asked at each step, before the run and the gravity. After `true`, they do not run, and a launch
   * made before this rule does not hold the hero. Write both `x` and `y`: the other keeps its speed.
   * @param priority - As for `airJump`.
   */
  takeOver(rule: PlatformerRule, priority?: number): void;
  onJump(fn: (kind: "ground" | "air") => void): void;
  /** The hero touches the ground, the first time too. */
  onLand(fn: () => void): void;
}

/** A time that ends on a step counts: five steps of 1/50 are not exactly 0.1. */
const ROUNDING = 1e-6;
/** A timer with no time left, whatever the step. */
const SPENT = -1;

const IDLE: Readonly<PlatformerIntent> = { x: 0, jumpPressed: false, jumpHeld: false };

interface Ranked {
  readonly rule: PlatformerRule;
  readonly priority: number;
}

/** A new list, in the order of the questions: a rule may add one while a list is read. */
const ranked = (rules: readonly Ranked[], rule: PlatformerRule, priority?: number) =>
  // Not a number is 0: it would break the order of all the others.
  [...rules, { rule, priority: priority || 0 }].sort((a, b) => b.priority - a.priority);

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
  let airJumps: readonly Ranked[] = [];
  let takeOvers: readonly Ranked[] = [];
  let facing: -1 | 1 = 1;
  /** Time left to jump with no ground, then time left for the last press. */
  let coyote = SPENT;
  let buffer = SPENT;
  /** It goes up by its own jump, not released yet. */
  let cuttable = false;
  let wasGrounded = false;
  /** What `launch` gave for this step, then the x that it gave until the landing. */
  let launchedX = false;
  let launchedY = false;
  let carried = false;
  /** The one object that all rules get, at each step. */
  const now = { dt: 0, intent: IDLE, velocity, grounded: false };
  const ask = ({ rule }: Ranked): boolean => rule(now);
  /** The rule that takes the step swallows the launches before it: only its own is left. */
  const askTakeOver = ({ rule }: Ranked): boolean => {
    const beforeX = launchedX;
    const beforeY = launchedY;
    launchedX = launchedY = false;
    if (rule(now)) return true;
    launchedX ||= beforeX;
    launchedY ||= beforeY;
    return false;
  };

  const jumpNow = (kind: "ground" | "air"): void => {
    if (!launchedY) velocity.y = -settings.jump;
    coyote = buffer = SPENT;
    cuttable = !launchedY;
    carried = launchedX;
    for (const fn of jumpListeners) fn(kind);
  };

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
      const landed = !wasGrounded;
      wasGrounded = onGround && velocity.y >= 0;
      if (wasGrounded && landed) for (const fn of landListeners) fn();
      // A listener or a rule may launch the hero, or stop it somewhere else.
      now.grounded = wasGrounded && !launchedY;
      coyote = now.grounded ? settings.coyoteTime : coyote - dt;
      buffer = intent.jumpPressed ? settings.jumpBuffer : buffer - dt;
      if (intent.x !== 0) facing = intent.x < 0 ? -1 : 1;

      now.dt = dt;
      now.intent = intent;
      if (takeOvers.some(askTakeOver)) {
        carried &&= launchedX;
        cuttable = false;
      } else {
        const standing = wasGrounded && !launchedY;
        if (standing) carried = false;
        if (!carried && !launchedX) velocity.x = intent.x * settings.run;
        if (standing) velocity.y = 0;
        else if (!launchedY) velocity.y += settings.gravity * dt;

        const wanted = buffer >= -ROUNDING;
        // From here, a launch is the one of a rule.
        launchedX = launchedY = false;
        if (wanted && (standing || coyote >= -ROUNDING)) jumpNow("ground");
        else if (wanted && airJumps.some(ask)) jumpNow("air");
        // From the step after the jump: the shortest tap gives the same height everywhere.
        else if (cuttable && !intent.jumpHeld) {
          if (velocity.y < 0) velocity.y *= settings.shortJump;
          cuttable = false;
        }
      }
      launchedX = launchedY = false;
    },
    bump() {
      // The ceiling was met before the launch.
      if (velocity.y < 0 && !launchedY) velocity.y = 0;
    },
    stop() {
      velocity.x = velocity.y = 0;
      coyote = buffer = SPENT;
      cuttable = wasGrounded = launchedX = launchedY = carried = false;
    },
    launch({ x, y }) {
      if (x !== undefined) {
        velocity.x = x;
        launchedX = true;
      }
      if (y !== undefined) {
        velocity.y = y;
        launchedY = true;
        coyote = buffer = SPENT;
        cuttable = false;
      }
      // On the ground, x alone is for one step: the hero may be past a ledge at the next one.
      if (launchedX) carried = !wasGrounded || velocity.y < 0;
    },
    airJump: (rule, priority) => void (airJumps = ranked(airJumps, rule, priority)),
    takeOver: (rule, priority) => void (takeOvers = ranked(takeOvers, rule, priority)),
    onJump: (fn) => void jumpListeners.push(fn),
    onLand: (fn) => void landListeners.push(fn),
  };
}
