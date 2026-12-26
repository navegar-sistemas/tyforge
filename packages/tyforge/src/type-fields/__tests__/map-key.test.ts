import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { FMapKey } from "@tyforge/index";
import { isFailure } from "@tyforge/result/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";

const valid = [
  "a",
  "theme",
  "endereço.principal",
  "x-request-id",
  "Nome Completo",
  "日本語",
  "x".repeat(255),
];
const outOfRules = [
  "",
  "   ",
  " a",
  "a ",
  "a\u00a0",
  "a\nb",
  "a\tb",
  "a\r\nb",
  "a\u0000b",
  "a\u007fb",
  "a\u0085b",
  "x".repeat(256),
];
const notString = [1, true, null, undefined, {}, ["a"]];

describe("FMapKey", () => {
  for (const key of valid) {
    it(`aceita ${JSON.stringify(key.slice(0, 20))} (${key.length})`, () => {
      const result = FMapKey.create(key);

      if (isFailure(result)) throw result.error;
      assert.equal(result.value.getValue(), key);
      assert.equal(result.value.toString(), key);
      assert.equal(result.value.formatted(), key);
      assert.equal(FMapKey.createOrThrow(key).getValue(), key);
    });
  }

  for (const key of outOfRules) {
    const label = `${JSON.stringify(key.slice(0, 20))} (${key.length})`;

    it(`create() recusa ${label}`, () => {
      const result = FMapKey.create(key, "labels.key");

      assert.ok(isFailure(result));
      assert.equal(result.error.field, "labels.key");
      assert.throws(() => FMapKey.createOrThrow(key), ExceptionValidation);
    });

    it(`assign() lê ${label} sem alterar`, () => {
      const result = FMapKey.assign(key);

      if (isFailure(result)) throw result.error;
      assert.equal(result.value.getValue(), key);
    });
  }

  it("recusa o que não é string em create() e assign()", () => {
    for (const value of notString) {
      assert.ok(isFailure(FMapKey.create<unknown>(value)));
      assert.ok(isFailure(FMapKey.assign<unknown>(value)));
    }
  });
});
