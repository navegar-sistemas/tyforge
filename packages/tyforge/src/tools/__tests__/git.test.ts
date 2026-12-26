import { after, before, describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { execFileSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { ToolGit } from "@tyforge/tools/git.tool";

describe("ToolGit.getStagedFiles", () => {
  const original = process.cwd();
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "tool-git-"));
  const pkg = path.join(root, "packages", "a");

  before(() => {
    fs.mkdirSync(path.join(pkg, "src"), { recursive: true });
    fs.writeFileSync(path.join(root, "root.ts"), "");
    fs.writeFileSync(path.join(pkg, "src", "x.ts"), "");
    fs.writeFileSync(path.join(pkg, "readme.md"), "");
    // A hook exports GIT_DIR, which would point git at the real repository.
    for (const name of Object.keys(process.env)) {
      if (name.startsWith("GIT_")) delete process.env[name];
    }
    execFileSync("git", ["init", "--quiet"], { cwd: root });
    execFileSync("git", ["add", "."], { cwd: root });
  });

  after(() => {
    process.chdir(original);
    fs.rmSync(root, { recursive: true });
  });

  it("lists every staged file from the repository root", () => {
    process.chdir(root);

    assert.deepEqual(ToolGit.getStagedFiles(".ts"), [
      "packages/a/src/x.ts",
      "root.ts",
    ]);
  });

  it("lists only the files of the current package, relative to it", () => {
    process.chdir(pkg);

    assert.deepEqual(ToolGit.getStagedFiles(".ts"), ["src/x.ts"]);
    assert.deepEqual(ToolGit.getStagedFiles(), ["readme.md", "src/x.ts"]);
  });
});
