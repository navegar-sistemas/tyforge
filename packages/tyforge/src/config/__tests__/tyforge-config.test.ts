import { describe, it, beforeEach, afterEach } from "node:test";
import { strict as assert } from "node:assert";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import {
  loadTyForgeConfig,
  clearConfigCache,
} from "@tyforge/config/tyforge-config";

let dir: string;
let configPath: string;

beforeEach(() => {
  dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "tyf-cfg-")));
  configPath = path.join(dir, "tyforge.config.json");
  clearConfigCache();
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  clearConfigCache();
});

function write(obj: unknown): void {
  fs.writeFileSync(configPath, JSON.stringify(obj), "utf-8");
}

describe("loadTyForgeConfig — pinning", () => {
  it("defaults pinning.strict to false when omitted", () => {
    write({ schema: { validate: { create: "full" } } });
    assert.equal(loadTyForgeConfig(configPath).pinning.strict, false);
  });

  it("reads pinning.strict: true", () => {
    write({ pinning: { strict: true } });
    assert.equal(loadTyForgeConfig(configPath).pinning.strict, true);
  });

  it("reads pinning.strict: false", () => {
    write({ pinning: { strict: false } });
    assert.equal(loadTyForgeConfig(configPath).pinning.strict, false);
  });

  it("falls back to defaults when pinning.strict is not a boolean", () => {
    write({ pinning: { strict: "yes" } });
    assert.equal(loadTyForgeConfig(configPath).pinning.strict, false);
  });
});

describe("loadTyForgeConfig — publish.releaseBranch", () => {
  it("defaults to main when omitted", () => {
    write({ pinning: { strict: false } });
    assert.equal(loadTyForgeConfig(configPath).publish.releaseBranch, "main");
  });

  it("reads a custom release branch", () => {
    write({ publish: { releaseBranch: "release" } });
    assert.equal(
      loadTyForgeConfig(configPath).publish.releaseBranch,
      "release",
    );
  });

  it("falls back to defaults when releaseBranch is empty (invalid)", () => {
    write({ publish: { releaseBranch: "  " } });
    assert.equal(loadTyForgeConfig(configPath).publish.releaseBranch, "main");
  });
});
