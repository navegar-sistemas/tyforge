import { execSync } from "node:child_process";
import { Check } from "../check.base";

export class CheckFormat extends Check {
  constructor() {
    super("prettier", "blocking");
  }

  async run() {
    try {
      execSync("npx prettier --check 'packages/*/src/**/*.ts'", {
        cwd: this.repoRoot(),
        stdio: "pipe",
        encoding: "utf-8",
        timeout: 60000,
      });
      return this.pass();
    } catch (e) {
      return this.fail(
        this.extractError(e, {
          stream: "stdout",
          limit: 10,
        }),
      );
    }
  }
}
