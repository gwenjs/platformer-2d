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

  it("@gwenjs/input is the one optional peer", () => {
    const optional = Object.entries(manifest.peerDependenciesMeta ?? {});
    expect(optional).toEqual([["@gwenjs/input", { optional: true }]]);
    // Up to 0.1.2, two `defineAction` of one name are two actions: the keys of a game move nothing.
    expect(manifest.peerDependencies["@gwenjs/input"]).toBe("^0.2.0");
  });

  it("names no sound and no camera", () => {
    expect(text).not.toMatch(/audio|howler|camera/i);
  });
});
