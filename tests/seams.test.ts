// The moves that a game adds to the motion, with a floor at y = 0 written by hand.
import { describe, expect, it } from "vitest";
import { createPlatformerMotion } from "../src/index.js";
import type { PlatformerIntent, PlatformerMotionSettings, PlatformerStep } from "../src/index.js";

const DT = 1 / 60;
const PULL = 1500 * DT;

/** A hero that stands on the floor, or falls from a place in the air. */
function stage(y = 0, settings: Partial<PlatformerMotionSettings> = {}) {
  const motion = createPlatformerMotion(settings);
  const jumps: string[] = [];
  motion.onJump((kind) => jumps.push(kind));
  const at = { x: 0, y };
  /** One step. Gives the speed that the hero had in it. */
  const step = (intent: Partial<PlatformerIntent> = {}): { x: number; y: number } => {
    motion.step(DT, { x: 0, jumpPressed: false, jumpHeld: false, ...intent }, at.y === 0);
    at.x += motion.velocity.x * DT;
    at.y = Math.min(at.y + motion.velocity.y * DT, 0);
    return { ...motion.velocity };
  };
  const top = (): number => {
    let highest = at.y;
    for (let i = 0; i < 120; i += 1) {
      step();
      highest = Math.min(highest, at.y);
    }
    return -highest;
  };
  step();
  return { motion, at, step, top, jumps };
}
const PRESS = { jumpPressed: true, jumpHeld: true };

describe("launch", () => {
  it("goes as high as a jump of the same speed, and no release cuts it", () => {
    const jumper = stage(0, { shortJump: 1 });
    jumper.step(PRESS);
    const launched = stage();
    launched.step(PRESS);
    launched.at.y = 0;
    launched.motion.launch({ y: -600 });
    const height = launched.top();
    expect(height).toBeGreaterThan(120);
    expect(height).toBeCloseTo(jumper.top());
  });

  it("with x, keeps it until the landing, whatever the player holds", () => {
    const { motion, at, step } = stage();
    motion.launch({ x: -300, y: -200 });
    const speeds = [];
    do speeds.push(step({ x: 1 }).x);
    while (at.y < 0);
    expect(speeds.length).toBeGreaterThan(10);
    expect(new Set(speeds)).toEqual(new Set([-300]));
    expect(step({ x: 1 }).x).toBe(240);
  });

  it("with x, gives the hero back to the player at a jump", () => {
    const { motion, step } = stage(-500);
    motion.airJump(() => true);
    motion.launch({ x: -300 });
    expect(step({ x: 1 }).x).toBe(-300);
    expect(step({ x: 1 }).x).toBe(-300);
    step({ x: 1, ...PRESS });
    expect(step({ x: 1, jumpHeld: true }).x).toBe(240);
  });

  it("with x alone on the ground, lasts one step, as for a conveyor", () => {
    const { motion, step } = stage();
    motion.takeOver(() => false);
    motion.launch({ x: 90 });
    expect(step()).toEqual({ x: 90, y: 0 });
    expect(step()).toEqual({ x: 0, y: 0 });
  });

  it.each([0, 1])("with x alone on the ground, does not hold the hero past a ledge", (late) => {
    const { motion, at, step } = stage();
    motion.launch({ x: 90 });
    if (late === 0) step();
    at.y = -100;
    // `late`: the ground ended between the launch and its step.
    if (late === 1) expect(step({ x: -1 }).x).toBe(90);
    expect(step({ x: -1 }).x).toBe(-240);
  });

  it.each([0, 1])("with x, holds the hero that just jumped: a long jump", (late) => {
    const { motion, step } = stage();
    if (late === 0) motion.onJump(() => motion.launch({ x: 500 }));
    step(PRESS);
    if (late === 1) motion.launch({ x: 500 });
    for (let i = 0; i < 3; i += 1) expect(step({ jumpHeld: true }).x).toBe(500);
  });

  it("with y alone, leaves the run to the player", () => {
    const { motion, step } = stage();
    motion.launch({ y: -600 });
    expect(step({ x: 1 })).toEqual({ x: 240, y: -600 });
  });

  it("spends the late jump and the early jump", () => {
    const { motion, step, jumps } = stage(-1, { jumpBuffer: 0.5 });
    step(PRESS); // in the air: it waits for the floor
    motion.launch({ y: -50 });
    for (let i = 0; i < 10; i += 1) step({ jumpHeld: true });
    expect(jumps).toEqual([]);
    step(); // on the floor
    motion.launch({ y: -50 });
    step();
    step(PRESS);
    expect(jumps).toEqual([]);
  });

  it("works from onLand: the hero bounces", () => {
    const { motion, at, step, jumps } = stage(-1);
    const grounded: boolean[] = [];
    motion.takeOver((now) => grounded.push(now.grounded) < 0);
    motion.onLand(() => motion.launch({ y: -400 }));
    while (at.y < 0) step();
    expect(step().y).toBe(-400);
    expect(grounded.at(-1)).toBe(false);
    expect(step(PRESS).y).toBeCloseTo(-400 + PULL);
    expect(jumps).toEqual([]);
  });

  it("wins over a ceiling met before it, and `stop` forgets it", () => {
    const { motion, step } = stage(-500);
    motion.launch({ x: 100, y: -400 });
    motion.bump();
    expect(step()).toEqual({ x: 100, y: -400 });
    motion.launch({ x: 100, y: -400 });
    motion.stop();
    expect(step({ x: 1 })).toEqual({ x: 240, y: PULL });
    const stopped = stage();
    stopped.motion.launch({ x: 100 });
    stopped.motion.stop();
    expect(stopped.step({ x: 1 })).toEqual({ x: 240, y: 0 });
  });
});

describe("airJump", () => {
  it("is asked with no ground only, and jumps at settings.jump", () => {
    const { motion, step, jumps } = stage();
    let left = 1;
    motion.airJump(() => left-- > 0);
    step(PRESS);
    expect([jumps, left]).toEqual([["ground"], 1]);
    step({ jumpHeld: true });
    expect(step(PRESS).y).toBe(-600);
    for (let i = 0; i < 5; i += 1) step(i === 0 ? PRESS : { jumpHeld: true });
    expect(jumps).toEqual(["ground", "air"]);
    // The release cuts it, as any jump.
    expect(step().y).toBeGreaterThan(-300);
  });

  it("takes the speed that its rule gives to launch: a wall jump", () => {
    const { motion, step, jumps } = stage(-500);
    motion.airJump(() => {
      motion.launch({ x: 300, y: -450 });
      return true;
    });
    expect(step({ x: -1, ...PRESS })).toEqual({ x: 300, y: -450 });
    expect(step({ x: -1 })).toEqual({ x: 300, y: -450 + PULL });
    expect(jumps).toEqual(["air"]);
  });

  it("jumps at settings.jump at the step of a launch from outside", () => {
    const { motion, step } = stage(-500);
    motion.airJump(() => true);
    motion.launch({ x: -300, y: -100 });
    expect(step(PRESS).y).toBe(-600);
    expect(step({ x: 1, jumpHeld: true }).x).toBe(240);
  });

  it("asks the rules in order, up to the first that answers true", () => {
    const { motion, step } = stage(-500);
    const asked: string[] = [];
    motion.airJump(() => asked.push("no") < 0);
    motion.airJump(() => asked.push("yes") > 0);
    motion.airJump(() => asked.push("never") > 0);
    step(PRESS);
    expect(asked).toEqual(["no", "yes"]);
  });
});

describe("priority", () => {
  /** The rules that a step asks: each one says `false`, in the order in which it is asked. */
  const asked = (seam: "airJump" | "takeOver", added: [string, number?][]): string[] => {
    const { motion, step } = stage(-500);
    const names: string[] = [];
    for (const [name, priority] of added) motion[seam](() => names.push(name) < 0, priority);
    step(PRESS);
    return names;
  };

  it.each(["airJump", "takeOver"] as const)(
    "%s asks the highest first, whatever the order of the calls",
    (seam) => {
      const rules: [string, number][] = [
        ["low", -10],
        ["high", 5],
        ["middle", 1],
      ];
      expect(asked(seam, rules)).toEqual(["high", "middle", "low"]);
      expect(asked(seam, [...rules].reverse())).toEqual(["high", "middle", "low"]);
    },
  );

  it.each(["airJump", "takeOver"] as const)(
    "%s: with none it is 0, and at the same one the first added is asked first",
    (seam) => {
      const rules: [string, number?][] = [["under", -1], ["first"], ["second", 0], ["over", 1]];
      expect(asked(seam, rules)).toEqual(["over", "first", "second", "under"]);
    },
  );

  it("not a number is 0: the others keep their order", () => {
    const rules: [string, number][] = [
      ["low", 1],
      ["broken", Number.NaN],
      ["high", 5],
    ];
    expect(asked("takeOver", rules)).toEqual(["high", "low", "broken"]);
  });

  it("a rule added by a rule is asked from the next step, and nobody is asked twice", () => {
    const { motion, step } = stage(-500);
    const names: string[] = [];
    motion.takeOver(() => {
      if (names.push("first") === 1) motion.takeOver(() => names.push("new") < 0, 1);
      return false;
    });
    motion.takeOver(() => names.push("last") < 0);
    step();
    step();
    expect(names).toEqual(["first", "last", "new", "first", "last"]);
  });

  it("a dash added after a slide still hears its press", () => {
    const { motion, step } = stage(-500);
    let dash = 0;
    motion.takeOver(({ velocity }) => {
      Object.assign(velocity, { x: 0, y: 80 });
      return true;
    }, -30);
    motion.takeOver(({ intent, velocity }) => {
      if (intent.jumpPressed) dash = 2;
      if (dash === 0) return false;
      dash -= 1;
      Object.assign(velocity, { x: 900, y: 0 });
      return true;
    }, -10);
    expect(step()).toEqual({ x: 0, y: 80 });
    expect(step(PRESS)).toEqual({ x: 900, y: 0 });
    expect(step()).toEqual({ x: 900, y: 0 });
    expect(step()).toEqual({ x: 0, y: 80 });
  });
});

describe("takeOver", () => {
  it("owns the step: no run, no gravity, no jump", () => {
    const { motion, step, jumps } = stage(-500);
    motion.launch({ x: -300 });
    step();
    let dash = 3;
    motion.takeOver(({ velocity }) => {
      if (dash === 0) return false;
      dash -= 1;
      Object.assign(velocity, { x: 900, y: 0 });
      return true;
    });
    motion.airJump(() => true);
    for (let i = 0; i < 3; i += 1) expect(step(i === 0 ? PRESS : {})).toEqual({ x: 900, y: 0 });
    expect(jumps).toEqual([]);
    // The press still waits: it jumps when the dash ends. The run is the player's again.
    expect(step({ x: 1 })).toEqual({ x: 240, y: -600 });
  });

  it("asks the rules in order at each step, up to the first that answers true", () => {
    const { motion, step } = stage();
    const asked: string[] = [];
    motion.takeOver(() => asked.push("no") < 0);
    motion.takeOver(() => asked.push("yes") > 0);
    motion.takeOver(() => asked.push("never") > 0);
    step();
    step();
    expect(asked).toEqual(["no", "yes", "no", "yes"]);
  });

  it("ends a jump under way: a release after it cuts nothing", () => {
    const { motion, step } = stage();
    let take = false;
    motion.takeOver(() => take);
    step(PRESS);
    take = true;
    step({ jumpHeld: true });
    take = false;
    expect(step().y).toBeCloseTo(-600 + PULL);
  });

  it.each([
    [1, "outside"],
    [2, "outside"],
    [3, "outside"],
    [3, "the rule before it"],
  ])("swallows at step %i of a dash a launch from %s", (hit, from) => {
    const { motion, step } = stage(-500);
    let dash = 0;
    const launch = (): void => motion.launch({ x: -300, y: -300 });
    motion.takeOver(() => {
      if (from !== "outside" && dash + 1 === hit) launch();
      return false;
    });
    motion.takeOver(({ velocity }) => {
      dash += 1;
      if (dash < 4) Object.assign(velocity, { x: 900, y: 0 });
      return dash < 4;
    });
    for (let i = 1; i < 4; i += 1) {
      if (from === "outside" && i === hit) launch();
      expect(step()).toEqual({ x: 900, y: 0 });
    }
    expect(step({ x: 1 })).toEqual({ x: 240, y: PULL });
  });

  it("keeps the speed that its rule does not write, and gives the run back after it", () => {
    const { motion, step } = stage(-500);
    let taken = false;
    motion.takeOver(({ velocity }) => {
      if (taken) return false;
      velocity.x = 900;
      return (taken = true);
    });
    motion.launch({ x: -300, y: -300 });
    expect(step({ x: 1 })).toEqual({ x: 900, y: -300 });
    expect(step({ x: 1 })).toEqual({ x: 240, y: -300 + PULL });
  });

  it("may launch the hero and leave the step: a spring", () => {
    const { motion, step } = stage();
    const seen: PlatformerStep[] = [];
    motion.takeOver((now) => {
      seen.push({ ...now });
      if (now.grounded) motion.launch({ y: -800 });
      return false;
    });
    expect(step({ x: 1 })).toEqual({ x: 240, y: -800 });
    expect(step({ x: 1 })).toEqual({ x: 240, y: -800 + PULL });
    expect(seen.map(({ dt, grounded, intent }) => [dt, grounded, intent.x])).toEqual([
      [DT, true, 1],
      [DT, false, 1],
    ]);
  });

  it("and launch: the x lasts after the step that the rule took", () => {
    const { motion, step } = stage(-500);
    let hit = true;
    motion.takeOver(() => {
      if (!hit) return false;
      hit = false;
      motion.launch({ x: -300, y: -200 });
      return true;
    });
    expect(step({ x: 1 })).toEqual({ x: -300, y: -200 });
    expect(step({ x: 1 })).toEqual({ x: -300, y: -200 + PULL });
  });
});
