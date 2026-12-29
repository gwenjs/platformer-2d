import { expect } from "@playwright/test";
import type { Page } from "@playwright/test";

/** Each file of the page that holds the code of `@gwenjs/camera-core`, with what goes wrong on the page. */
export async function oneCopy(page: Page, project: string): Promise<void> {
  const files: string[] = [];
  const wrong: string[] = [];
  const reads: Promise<void>[] = [];
  page.on("pageerror", (error) => wrong.push(`page error: ${error.message}`));
  page.on("console", (line) => {
    if (line.type() === "error" || line.type() === "warning") wrong.push(`${line.type()}: ${line.text()}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) wrong.push(`${response.status()} ${response.url()}`);
    if (response.request().resourceType() !== "script") return;
    const read = async () => {
      const { pathname } = new URL(response.url());
      const raw = /camera-core\/dist\//.test(pathname);
      const text = await response.text();
      const bundled = /^\/\/ ?(#region )?[^\n]*\/camera-core\/dist\//m.test(text);
      // The files of one raw `dist` are one copy.
      const copy = raw ? `raw ${pathname.replace(/\/dist\/.*/, "/dist/")}` : `pre-bundled ${pathname}`;
      if ((raw || bundled) && !files.includes(copy)) files.push(copy);
    };
    reads.push(read());
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await Promise.all(reads);
  console.log(`COPIES [${project}] ${files.length}: ${files.sort().join(" | ")}`);
  console.log(`WRONG [${project}] ${wrong.length}: ${wrong.join(" | ")}`);
  expect(files).toHaveLength(1);
}
