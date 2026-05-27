import { spawnSync } from "node:child_process";
import { Check } from "../check.base";

export class CheckTests extends Check {
  constructor() {
    super("tests", "blocking");
  }

  async run() {
    const result = spawnSync("npm", ["run", "test"], {
      cwd: this.repoRoot(),
      encoding: "utf-8",
      timeout: 180000,
      env: { ...process.env, NODE_OPTIONS: "" },
      stdio: ["pipe", "pipe", "pipe"],
    });

    if (result.status === 0) {
      return this.pass([]);
    }

    const lines = (result.stdout ?? "")
      .split("\n")
      .filter(
        (l) => l.includes("✖") || l.includes("FAIL") || l.startsWith("ℹ fail"),
      );
    return this.fail(
      lines.length > 0 ? lines : [`exit code: ${result.status}`],
    );
  }
}
