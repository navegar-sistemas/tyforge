import * as fs from "node:fs";
import * as path from "node:path";
import { execFileSync } from "node:child_process";
import { Check } from "../check.base";

export class CheckLint extends Check {
  constructor() {
    super("tyforge-guard", "blocking");
  }

  async run() {
    const root = this.repoRoot();
    const guardBin = path.join(root, "packages", "guard", "dist", "index.js");
    if (!fs.existsSync(guardBin)) {
      return this.fail(["Guard binary not found — run npm run build first"]);
    }
    try {
      execFileSync("node", [guardBin], {
        cwd: root,
        stdio: "pipe",
        encoding: "utf-8",
        timeout: 60000,
      });
      return this.pass();
    } catch (e) {
      return this.fail(this.extractError(e, { stream: "stdout" }));
    }
  }
}
