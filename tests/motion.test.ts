// The motion alone, with collisions written by hand: a floor at y = 0 that ends at a ledge.
import { describe, expect, it } from "vitest";
import { createPlatformerMotion } from "../src/index.js";
import type { PlatformerIntent, PlatformerMotion, PlatformerMotionSettings } from "../src/index.js";

const DT = 1 / 60;
const IDLE: PlatformerIntent = { x: 0, jumpPressed: false, jumpHeld: false };
/** The button goes down at step `from` and stays down for `held` steps. */
const press =
  (from: number, held = 1, x = 0) =>
  (step: number): PlatformerIntent => ({
    x,
    jumpPressed: step === from,
    jumpHeld: step >= from && step < from + held,
  });

interface Run {
  readonly motion: PlatformerMotion;
  /** One row per step: the place after it. */
  readonly path: { x: number; y: number }[];
  /** The steps of the jumps, their kinds, and the steps of the landings. */
  readonly jumps: number[];
  readonly kinds: string[];
  readonly landings: number[];
}

function play(
  settings: Partial<PlatformerMotionSettings>,
  tape: (step: number) => PlatformerIntent,
  { steps = 120, y = 0, ledge = Infinity, dt = DT } = {},
): Run {
  const motion = createPlatformerMotion(settings);
  const run: Run = { motion, path: [], jumps: [], kinds: [], landings: [] };
  let step = 0;
  motion.onJump((kind) => {
    run.jumps.push(step);
    run.kinds.push(kind);
  });
  motion.onLand(() => run.landings.push(step));
  const at = { x: 0, y };
  for (; step < steps; step += 1) {
    motion.step(dt, tape(step), at.y === 0 && at.x <= ledge);
    at.x += motion.velocity.x * dt;
    const next = at.y + motion.velocity.y * dt;
    at.y = at.y <= 0 && next > 0 && at.x <= ledge ? 0 : next;
    run.path.push({ ...at });
  }
  return run;
}
const top = ({ path }: Run): number => -Math.min(...path.map(({ y }) => y));

/** The step where a hero that falls from 60 units touches the floor. */
const LANDING = play({}, () => IDLE, { y: -60 }).landings[0] ?? 0;

describe("the settings", () => {
  it("keep their default when the game gives `undefined`", () => {
    // What a game without `exactOptionalPropertyTypes` may write.
    const given: Partial<PlatformerMotionSettings> = { jump: 500 };
    Reflect.set(given, "run", undefined);
    expect(createPlatformerMotion(given).settings).toMatchObject({ run: 240, jump: 500 });
  });
});

describe("the run", () => {
  it("goes at `run` units per second, by the amount of x, and faces the last side", () => {
    const { motion, path } = play({ run: 300 }, () => ({ ...IDLE, x: 0.5 }), { steps: 60 });
    expect(path.at(-1)?.x).toBeCloseTo(150);
    motion.step(DT, { ...IDLE, x: -1 }, true);
    expect([motion.velocity.x, motion.facing]).toEqual([-300, -1]);
    motion.step(DT, IDLE, true);
    expect([motion.velocity.x, motion.facing]).toEqual([0, -1]);
  });
});

describe("the jump", () => {
  it("goes about as high as `Math.sqrt(2 * gravity * h)` says", () => {
    const h = 200;
    const gravity = 1000;
    const jump = Math.sqrt(2 * gravity * h);
    // The first step moves at the full speed: half a step more.
    expect(top(play({ jump, gravity }, press(0, 60)))).toBeCloseTo(h + (jump * DT) / 2, 0);
  });

  it("starts once for each press, even when the button stays down", () => {
    const { jumps, kinds, landings } = play({}, press(5, 200), { steps: 200 });
    expect([jumps, kinds]).toEqual([[5], ["ground"]]);
    expect(landings).toEqual([0, 54]);
  });

  it("rises when the game still says `onGround` a step later", () => {
    const { motion, landings } = play({}, press(0, 60), { steps: 1 });
    motion.step(DT, { x: 0, jumpPressed: false, jumpHeld: true }, true);
    expect(motion.velocity.y).toBeCloseTo(-600 + 1500 * DT);
    expect(landings).toEqual([0]);
  });

  it("does not start again in the air inside coyoteTime", () => {
    const twice = (step: number): PlatformerIntent => ({
      ...IDLE,
      jumpPressed: step === 5 || step === 7,
    });
    expect(play({}, twice, { steps: 20 }).jumps).toEqual([5]);
  });

  it("takes the speed of `settings.jump` changed while the game runs", () => {
    const { motion } = play({}, () => IDLE, { steps: 3 });
    motion.settings.jump = 900;
    motion.step(DT, { x: 0, jumpPressed: true, jumpHeld: true }, true);
    expect(motion.velocity.y).toBe(-900);
  });
});

describe("coyoteTime", () => {
  // The hero leaves the ledge at once: step 0 is on the ground, step 1 is not.
  const late = (steps: number, coyoteTime?: number): number[] =>
    play(coyoteTime === undefined ? {} : { coyoteTime }, press(steps, 5, 1), {
      ledge: 0,
      steps: 30,
    }).jumps;

  it("lets a jump start 0.1 s after the ledge, and not one step later", () => {
    expect(late(5)).toEqual([5]);
    expect(late(6)).toEqual([6]);
    expect(late(7)).toEqual([]);
  });

  it("counts the step where the time ends, whatever the length of a step", () => {
    // In floating point, 0.1 less five times 1/50 is below 0.
    const run = { ledge: 0, steps: 30, dt: 1 / 50 };
    expect(play({}, press(5, 5, 1), run).jumps).toEqual([5]);
    expect(play({}, press(6, 5, 1), run).jumps).toEqual([]);
  });

  it("at 0, wants the ground", () => {
    expect(late(0, 0)).toEqual([0]);
    expect(late(1, 0)).toEqual([]);
  });
});

describe("jumpBuffer", () => {
  const early = (steps: number, jumpBuffer?: number): number[] =>
    play(jumpBuffer === undefined ? {} : { jumpBuffer }, press(LANDING - steps, 20), {
      y: -60,
      steps: 60,
    }).jumps;

  it("keeps a press made 0.1 s before the floor, and not one step earlier", () => {
    expect(LANDING).toBeGreaterThan(8);
    expect(early(5)).toEqual([LANDING]);
    expect(early(6)).toEqual([LANDING]);
    expect(early(7)).toEqual([]);
  });

  it("at 0, wants the press on the ground", () => {
    expect(early(0, 0)).toEqual([LANDING]);
    expect(early(1, 0)).toEqual([]);
  });
});

describe("shortJump", () => {
  it("cuts the rise when the button is released early", () => {
    const full = top(play({}, press(0, 60)));
    expect(top(play({}, press(0, 3)))).toBeLessThan(full / 2);
    expect(top(play({}, press(0, 12)))).toBeLessThan(full);
    expect(top(play({}, press(0, 12)))).toBeGreaterThan(top(play({}, press(0, 3))));
  });

  it("cuts from the step after the jump: a press released before it is a tap like another", () => {
    const tap = top(play({}, press(0, 1)));
    expect(top(play({}, (step) => ({ ...IDLE, jumpPressed: step === 0 })))).toBe(tap);
    const { path, jumps } = play({}, press(LANDING - 3, 1), { y: -60, steps: 60 });
    expect(jumps).toEqual([LANDING]);
    expect(-Math.min(...path.slice(LANDING).map(({ y }) => y))).toBe(tap);
  });

  it("at 1, every jump is full", () => {
    expect(top(play({ shortJump: 1 }, press(0, 1)))).toBe(top(play({}, press(0, 60))));
  });

  it("does nothing to a fall", () => {
    const { motion } = play({}, press(0, 40), { steps: 40 });
    const { y } = motion.velocity;
    expect(y).toBeGreaterThan(0);
    motion.step(DT, IDLE, false);
    expect(motion.velocity.y).toBeCloseTo(y + 1500 * DT);
  });
});

describe("bump, stop and a step of 0 s", () => {
  it("bump stops a rise and not a fall", () => {
    const { motion } = play({}, press(0, 10), { steps: 5 });
    motion.bump();
    expect(motion.velocity.y).toBe(0);
    motion.step(DT, IDLE, false);
    motion.bump();
    expect(motion.velocity.y).toBeCloseTo(1500 * DT);
  });

  it("stop forgets the speed, the ground and the last press", () => {
    const { motion, jumps } = play({}, press(2, 1, 1), { steps: 2, ledge: 0 });
    motion.stop();
    expect(motion.velocity).toEqual({ x: 0, y: 0 });
    motion.step(DT, { x: 0, jumpPressed: true, jumpHeld: true }, false);
    expect(jumps).toEqual([]);
    motion.stop();
    motion.step(DT, IDLE, true);
    expect(jumps).toEqual([]);
  });

  it("stop forgets the ground: the next one is a landing", () => {
    const { motion, landings } = play({}, () => IDLE, { steps: 3 });
    motion.stop();
    motion.step(DT, IDLE, true);
    expect(landings).toEqual([0, 3]);
  });

  it("a step of 0 s changes nothing, and a press there is lost", () => {
    const { motion, jumps } = play({}, () => IDLE, { steps: 2 });
    motion.step(0, { x: 1, jumpPressed: true, jumpHeld: true }, true);
    expect([motion.velocity, jumps]).toEqual([{ x: 0, y: 0 }, []]);
    motion.step(DT, { ...IDLE, jumpHeld: true }, true);
    expect(jumps).toEqual([]);
  });
});
