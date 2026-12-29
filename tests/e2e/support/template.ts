/** The game of `template/`: it has nothing for the tests, so they read what the page draws. */
import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** One picture on the page: its place in the level, which one of its sheet it is, and its left and its top on the screen. */
export interface Drawn {
  readonly x: number;
  readonly y: number;
  readonly frame: number;
  readonly left: number;
  readonly top: number;
}
/** The size of each file of `src/art`: no two are the same. */
const FILES = {
  hero: { size: "80px 40px", frame: [20, 20], columns: 4 },
  slime: { size: "40px 20px", frame: [20, 20], columns: 2 },
  coin: { size: "60px 15px", frame: [15, 15], columns: 4 },
  ground: { size: "20px 20px", frame: [20, 20], columns: 1 },
  plank: { size: "20px 10px", frame: [20, 10], columns: 1 },
  door: { size: "20px 30px", frame: [20, 30], columns: 1 },
} as const;
/** The colours of the bat of the tutorial: with its two lives, then with one. */
const BAT = ["rgb(61, 52, 139)", "rgb(230, 57, 70)"];
export type Seen = Record<keyof typeof FILES | "bat", Drawn[]>;

export function look(page: Page): Promise<Seen> {
  return page.evaluate(
    ([files, bat]) => {
      // What a new level draws waits in the page, hidden, up to the picture that shows the level.
      const pictures = [...document.querySelectorAll<HTMLElement>("[data-gwen-slot] > *")].filter(
        (picture) => picture.checkVisibility({ visibilityProperty: true }),
      );
      const placeOf = (picture: HTMLElement) => {
        const { e: x, f: y } = new DOMMatrix(picture.parentElement?.style.transform);
        const { left, top } = picture.getBoundingClientRect();
        return { x, y, left, top };
      };
      const of = ({ size, frame, columns }: (typeof files)[keyof typeof files]): Drawn[] =>
        pictures
          .filter(({ style }) => style.backgroundSize === size)
          .map((picture) => {
            const [right = 0, down = 0] = picture.style.backgroundPosition
              .split(" ")
              .map(parseFloat);
            return { ...placeOf(picture), frame: -right / frame[0] + (-down / frame[1]) * columns };
          });
      return {
        hero: of(files.hero),
        slime: of(files.slime),
        coin: of(files.coin),
        ground: of(files.ground),
        plank: of(files.plank),
        door: of(files.door),
        bat: pictures
          .map((picture) => ({
            ...placeOf(picture),
            frame: bat.indexOf(picture.style.backgroundColor),
          }))
          .filter(({ frame }) => frame >= 0),
      };
    },
    [FILES, BAT] as const,
  );
}
export async function heroOf(page: Page): Promise<Drawn> {
  const [hero] = (await look(page)).hero;
  if (hero === undefined) throw new Error("no hero on the page");
  return hero;
}
/** Opens the game with its time stopped, at the first picture of its hero. Gives the errors of the page. */
export async function open(page: Page, url = "/"): Promise<string[]> {
  const problems: string[] = [];
  // What the page said and asked for: a game that does not start has nothing else to show.
  const heard: string[] = [];
  page.on("console", (message) => heard.push(`${message.type()}: ${message.text()}`));
  page.on("request", (request) => heard.push(`asks ${request.url().slice(0, 200)}`));
  page.on("response", (answer) => heard.push(`${answer.status()} ${answer.url().slice(0, 200)}`));
  page.on("requestfailed", (request) => heard.push(`lost ${request.url().slice(0, 200)}`));
  page.on("pageerror", (error) => {
    problems.push(error.message);
    heard.push(`throws ${error.stack ?? error.message}`);
  });
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(1000);
  await page.goto(url);
  const started = async () => {
    await page.clock.runFor(16);
    return (await look(page)).hero.length;
  };
  await expect
    .poll(started, { intervals: [20] })
    .toBe(1)
    .catch((cause: unknown) => {
      throw new Error(`the game did not start:\n${heard.join("\n")}`, { cause });
    });
  return problems;
}
/**
 * Plays the level on the screen with the keys, from left to right, up to its door. The hero jumps before
 * a hole or a wall, and beats the enemy. When it is hurt or falls, it tries again. `floors` are the places where a part of the ground ends. `see` gets each picture on the way.
 * With `spares`, the hero runs into the enemy, up to the moment when it is hurt and back at its start.
 */
export async function finish(
  page: Page,
  floors: readonly number[],
  {
    see = () => {},
    spares = false,
  }: { readonly see?: (now: Seen) => void; readonly spares?: boolean } = {},
): Promise<Seen> {
  const down = new Set<string>();
  const hold = async (key: string, held: boolean) => {
    if (down.has(key) === held) return;
    await page.keyboard[held ? "down" : "up"](key);
    down[held ? "add" : "delete"](key);
  };
  // On its first picture, a level has not put each thing in its place.
  await page.clock.runFor(100);
  let before = await look(page);
  for (let i = 0; i < 1200; i += 1) {
    await page.clock.runFor(32);
    const now = await look(page);
    const [hero] = now.hero;
    const [last] = before.hero;
    see(now);
    // The door led to the other level, or the hero is back at its start.
    if (
      hero === undefined ||
      last === undefined ||
      now.door[0]?.x !== before.door[0]?.x ||
      (spares && hero.x < last.x - 200)
    ) {
      for (const key of ["ArrowLeft", "ArrowRight", "Space"]) await hold(key, false);
      return before;
    }
    const flies = Math.abs(hero.y - last.y) > 1;
    // It beats the enemy before it goes on: when it is past it, it comes back.
    const enemies = [...now.slime, ...now.bat];
    const [enemy] = spares ? [] : enemies;
    const ahead = enemy === undefined ? Infinity : enemy.x - hero.x;
    const back = ahead < -15;
    // In the air, it stops over what it comes down on.
    const over = [...enemies, ...now.plank].some(({ x }) => hero.x >= x && hero.x < x + 40);
    const ends = [...floors, ...now.plank.map(({ x }) => x + 60)];
    const jump = Math.abs(ahead) < 150 || ends.some((x) => hero.x > x - 30 && hero.x < x);
    await hold("ArrowLeft", back);
    await hold("ArrowRight", !back && !(flies && over));
    // The button is held up to the top of a jump: a short press is a short jump.
    await hold("Space", flies ? hero.y < last.y : jump);
    before = now;
  }
  throw new Error(`no way out in 1200 turns: ${JSON.stringify(before)}`);
}
