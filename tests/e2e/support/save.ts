/** The files of a game that are saved while it runs on the dev server of GWEN. */
import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import type { Browser, Page } from "@playwright/test";

/** Opens a first page, so that Vite finds and makes the packages of the game before the tests. */
export async function warm(browser: Browser): Promise<void> {
  const page = await browser.newPage();
  await page.goto("/", { waitUntil: "networkidle" });
  await page.close();
}

/** Vite does not see a change that comes less than 50 ms after another one of the same file. */
export async function write(file: string, text: string): Promise<void> {
  await new Promise((done) => setTimeout(done, 100));
  writeFileSync(file, text);
}
/** Writes a file, and waits until the server gives it: a page that opens now reads it. */
export async function serve(page: Page, file: string, address: string, text: string) {
  const said = `serve ${Date.now()}`;
  await write(file, `${text}console.info("${said}");\n`);
  await expect.poll(async () => (await page.request.get(address)).text()).toContain(said);
}
/**
 * Saves a file of the game, and waits for GWEN to say that the scene is swapped. The file says when
 * the page reads it: Vite sometimes sends the save before twice.
 */
export async function save(page: Page, file: string, text: string, scene = "Level"): Promise<void> {
  // A JSON file says nothing itself: the file that imports it says its text.
  const json = file.endsWith(".json");
  const said = json ? text : `save ${Date.now()}`;
  let read = false;
  const applied = page.waitForEvent("console", (line) => {
    read ||= line.text() === said;
    // GWEN says `not applied` of a scene whose new code threw: it is read too.
    return read && /\[GWEN HMR\] (?:not )?applied scene (\S+)/.exec(line.text())?.[1] === scene;
  });
  await Promise.all([applied, write(file, json ? text : `${text}console.info("${said}");\n`)]);
}
/** The message of the kit on the page: `src/page.ts`. GWEN has its own ones, with the same role. */
export const messageOfKit = (page: Page) => page.getByTitle("Click to close");
/** What the console says from now on. */
export function said(page: Page): string[] {
  const lines: string[] = [];
  page.on("console", (line) => void lines.push(line.text()));
  return lines;
}
/** Marks the window of the page: when the page loads again, it has a new window. The state of its history stays. */
export const mark = (page: Page) =>
  page.evaluate(() => void Object.assign(window, { samePage: true }));
/** The page did not load again since `mark`. */
export const samePage = (page: Page) => page.evaluate(() => "samePage" in window);
