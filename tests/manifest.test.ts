import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { root } from "./support/repo.js";

const text = readFileSync(path.join(root, "package.json"), "utf8");
const manifest: {
  peerDependencies: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  dependencies?: Record<string, string>;
} = JSON.parse(text);

describe("package.json", () => {
  it("core, kit, schema and physics2d are required peers, and nothing is a dependency", () => {
    const optional = manifest.peerDependenciesMeta ?? {};
    const required = Object.keys(manifest.peerDependencies).filter(
      (name) => optional[name]?.optional !== true,
    );
    expect(required.sort()).toEqual([
      "@gwenjs/core",
      "@gwenjs/kit",
      "@gwenjs/physics2d",
      "@gwenjs/schema",
    ]);
    expect(manifest.dependencies).toBeUndefined();
  });

  it("the modules that a game can turn off are optional peers, and nothing else is", () => {
    const optional = Object.entries(manifest.peerDependenciesMeta ?? {}).map(([name, meta]) => [
      name,
      { ...meta, range: manifest.peerDependencies[name] },
    ]);
    expect(Object.fromEntries(optional)).toEqual({
      "@gwenjs/camera2d": { optional: true, range: "^0.2.0" },
      // Up to 0.1.2, two `defineAction` of one name are two actions: the keys of a game move nothing.
      "@gwenjs/input": { optional: true, range: "^0.2.0" },
      "@gwenjs/renderer-html": { optional: true, range: "^0.4.0" },
    });
  });

  it("names no sound, and no camera but the one of the slot", () => {
    expect(text).not.toMatch(/audio|howler/i);
    expect(text.replaceAll('"@gwenjs/camera2d"', "")).not.toMatch(/camera/i);
  });
});
