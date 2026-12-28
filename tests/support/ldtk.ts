import { readFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { root } from "./repo.js";

/** The text of a file that the editor LDtk wrote: see `tests/fixtures/ldtk/README.md`. */
export const sample = (file: string): string =>
  gunzipSync(readFileSync(path.join(root, "tests/fixtures/ldtk", `${file}.gz`))).toString("utf8");

/** The same file, with a change that the author makes in the editor. */
export function changed(file: string, change: (project: any) => void): string {
  const project: unknown = JSON.parse(sample(file));
  change(project);
  return JSON.stringify(project, null, "\t");
}
/** For a project in one file. */
export const noFile = (file: string): never => {
  throw new Error(`the project asked for ${file}`);
};
