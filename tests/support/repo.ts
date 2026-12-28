import { readFileSync } from "node:fs";
import path from "node:path";

export const root = path.resolve(import.meta.dirname, "../..");

export const readText = (file: string): string => readFileSync(path.join(root, file), "utf8");

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** The parsed JSON of a file of the repository. Not an object: an empty record. */
export function readJson(file: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(readText(file));
  return isRecord(parsed) ? parsed : {};
}
