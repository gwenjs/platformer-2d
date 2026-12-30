/** The files of the releases and of the site. It reads their text: it does not prove a GitHub run. */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { root } from "./support/repo.js";

const readText = (file: string): string => readFileSync(path.join(root, file), "utf8");
const readJson = (file: string): Record<string, unknown> => JSON.parse(readText(file));

describe("repository shape", () => {
  it("the first release is 0.1.0, and release-please then follows the version of package.json", () => {
    const config = readJson("release-please-config.json");
    // Without it, release-please makes the first release 1.0.0.
    expect(config).toHaveProperty("initial-version", "0.1.0");
    expect(config).toHaveProperty(["packages", ".", "package-name"], "@gwenjs/platformer-2d");
    const { version } = readJson("package.json");
    expect(readJson(".release-please-manifest.json")).toEqual({ ".": version });
  });

  it("only a push on main of this repository starts a release", () => {
    const release = readText(".github/workflows/release.yml").replace(/\s+/g, " ");
    expect(release).toContain("on: workflow_run:");
    expect(release).toContain("branches: [main]");
    // `branches` reads the name of the head: a branch of a fork can be named main too.
    expect(release).toContain(
      "release-please: name: Release Please runs-on: ubuntu-latest if: >- " +
        "github.event.workflow_run.conclusion == 'success' && " +
        "github.event.workflow_run.event == 'push' && " +
        "github.event.workflow_run.head_repository.full_name == github.repository permissions:",
    );
  });

  it("only main puts the site online, and a pull request still builds it", () => {
    const docs = readText(".github/workflows/deploy-docs.yml");
    expect(docs).toMatch(/^ {2}pull_request:$/m);
    expect(docs).toMatch(/^ {2}deploy:\n {4}if: github\.ref == 'refs\/heads\/main'$/m);
    const build = docs.slice(docs.indexOf("  build:\n"), docs.indexOf("  deploy:\n"));
    expect(build).toContain("run: pnpm docs:build");
    expect(build).not.toMatch(/^ {4}if:/m);
  });
});
