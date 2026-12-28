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
    expect(Object.keys(manifest.peerDependencies)).toContain("@gwenjs/input");
  });

  it("names no sound and no camera", () => {
    expect(text).not.toMatch(/audio|howler|camera/i);
  });
});
