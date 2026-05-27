import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { satisfiesRange } from "@tyforge/pre-commit/checks/publish-ready";

describe("satisfiesRange — exact", () => {
  it("matches identical version", () => {
    assert.equal(satisfiesRange("0.2.22", "0.2.22"), true);
  });

  it("rejects different version", () => {
    assert.equal(satisfiesRange("0.2.23", "0.2.22"), false);
  });
});

describe("satisfiesRange — caret on 0.x (minor locked)", () => {
  it("accepts higher patch in same minor", () => {
    assert.equal(satisfiesRange("0.2.23", "^0.2.22"), true);
  });

  it("accepts the base version itself", () => {
    assert.equal(satisfiesRange("0.2.22", "^0.2.22"), true);
  });

  it("rejects next minor (0.3.0 breaks ^0.2.x)", () => {
    assert.equal(satisfiesRange("0.3.0", "^0.2.22"), false);
  });

  it("rejects version below the base", () => {
    assert.equal(satisfiesRange("0.2.21", "^0.2.22"), false);
  });
});

describe("satisfiesRange — caret on >=1.x (major locked)", () => {
  it("accepts higher minor in same major", () => {
    assert.equal(satisfiesRange("1.5.0", "^1.2.3"), true);
  });

  it("rejects next major", () => {
    assert.equal(satisfiesRange("2.0.0", "^1.2.3"), false);
  });
});

describe("satisfiesRange — caret on 0.0.x (patch locked)", () => {
  it("accepts the exact patch", () => {
    assert.equal(satisfiesRange("0.0.3", "^0.0.3"), true);
  });

  it("rejects next patch", () => {
    assert.equal(satisfiesRange("0.0.4", "^0.0.3"), false);
  });
});

describe("satisfiesRange — tilde (minor locked)", () => {
  it("accepts higher patch in same minor", () => {
    assert.equal(satisfiesRange("0.2.30", "~0.2.22"), true);
  });

  it("rejects next minor", () => {
    assert.equal(satisfiesRange("0.3.0", "~0.2.22"), false);
  });
});

describe("satisfiesRange — >=", () => {
  it("accepts any version at or above", () => {
    assert.equal(satisfiesRange("0.3.0", ">=0.2.22"), true);
    assert.equal(satisfiesRange("1.0.0", ">=0.2.22"), true);
  });

  it("rejects version below", () => {
    assert.equal(satisfiesRange("0.2.21", ">=0.2.22"), false);
  });
});

describe("satisfiesRange — unrecognized input", () => {
  it("returns true for non-semver local (cannot evaluate, fail-open)", () => {
    assert.equal(satisfiesRange("not-a-version", "^0.2.22"), true);
  });

  it("returns null for an unrecognized range format", () => {
    assert.equal(satisfiesRange("0.2.22", "workspace:*"), null);
    assert.equal(satisfiesRange("0.2.22", "1.x"), null);
    assert.equal(satisfiesRange("0.2.22", "^^0.2.22"), null);
  });
});
