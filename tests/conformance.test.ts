// The two profiles together run every check of the suite.
// Run `pnpm build` first.
import { checkPluginPackage } from "@gwenjs/plugin-conformance";
import { describe, expect, it } from "vitest";
import { root } from "./support/repo.js";

/**
 * What the profile `plugin` refuses because it does not know genre kits yet (gwenjs/gwen#2063).
 * One row for each kind of finding, whatever the number of files: a kind that is not reported any
 * more fails the test, as a new kind does.
 */
const REFUSED_FOR_A_KIT = [
  // A kit is made of plugins: it imports them.
  'CONFORMANCE:IMPORT_FORBIDDEN_ENTRY @gwenjs/physics2d cannot be imported by a plugin ("@gwenjs/physics2d")',
  // The project of the WASM tests lists its module.
  'CONFORMANCE:IMPORT_FORBIDDEN_ENTRY @gwenjs/physics2d cannot be imported by a plugin ("@gwenjs/physics2d/module")',
  // The entry `./controls`, and its test.
  'CONFORMANCE:IMPORT_FOREIGN_PLUGIN "@gwenjs/input" is another plugin package',
  'CONFORMANCE:IMPORT_FOREIGN_PLUGIN "@gwenjs/input/augment" is another plugin package',
  // `./module` brings them, and a game can turn them off.
  'CONFORMANCE:IMPORT_FOREIGN_PLUGIN "@gwenjs/camera2d/module" is another plugin package',
  'CONFORMANCE:IMPORT_FOREIGN_PLUGIN "@gwenjs/input/module" is another plugin package',
  'CONFORMANCE:IMPORT_FOREIGN_PLUGIN "@gwenjs/renderer-html/module" is another plugin package',
  // The looks of the tests. The kit takes any `Look`: it does not depend on this package.
  'CONFORMANCE:IMPORT_FOREIGN_PLUGIN "@gwenjs/sprite" is another plugin package',
  'CONFORMANCE:MANIFEST gwen.type must be "plugin"',
];

const run = async (profile: "package" | "plugin") => {
  const { checks, findings } = await checkPluginPackage({ root, profile, lockfileBase: "HEAD" });
  return { checks, findings: findings.map(({ code, message }) => `${code} ${message}`) };
};

// A check that gwen adds may run too: what it refuses is in the findings, and their list is exact.
describe("gwen-conformance", () => {
  it("profile package: nothing to say on what the package ships", async () => {
    expect(await run("package")).toEqual({
      checks: expect.arrayContaining([
        "exports",
        "snapshot-values",
        "snapshot-types",
        "publint",
        "attw",
        "readme",
        "manifest",
        "lockfile",
      ]),
      findings: [],
    });
  });

  it("profile plugin: refuses only what makes this package a kit", async () => {
    const { checks, findings } = await run("plugin");
    expect(checks).toEqual(
      expect.arrayContaining([
        "exports",
        "snapshot-values",
        "snapshot-types",
        "publint",
        "attw",
        "readme",
        "imports",
        "augment",
        "hooks",
        "error-prefix",
        "test-mocks",
        "peers",
        "side-effects",
        "module-types",
        "manifest",
        "lockfile",
      ]),
    );
    expect([...new Set(findings)].sort()).toEqual([...REFUSED_FOR_A_KIT].sort());
  });
});
