import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { TypeGuard } from "@tyforge/tools/type_guard";
import { FFloat } from "@tyforge/type-fields";

describe("casas decimais", () => {
  const cases: [number, number][] = [
    [0, 0],
    [-0, 0],
    [42, 0],
    [1e21, 0],
    [Number.MAX_VALUE, 0],
    [0.1, 1],
    [-10.25, 2],
    [0.000001, 6],
    [1e-7, 7],
    [-1.5e-7, 8],
    [1.23e-9, 11],
  ];
  for (const [value, expected] of cases) {
    it(`${value} tem ${expected}`, () => {
      assert.equal(TypeGuard.countDecimals(value), expected);
    });
  }

  it("isNumber recusa casas demais em números com expoente", () => {
    const check = (value: number, precision: number) =>
      TypeGuard.isNumber(value, "rate", 0, 1, precision).success;
    assert.equal(check(1e-7, 2), false);
    assert.equal(check(1e-7, 6), false);
    assert.equal(check(1e-7, 7), true);
    assert.equal(check(0.25, 2), true);
    assert.equal(check(0.255, 2), false);
  });

  it("FFloat respeita o limite de 10 casas", () => {
    assert.equal(FFloat.create(1e-10).success, true);
    assert.equal(FFloat.create(1e-11).success, false);
    assert.equal(FFloat.create(0.0123456789).success, true);
    assert.equal(FFloat.create(0.01234567891).success, false);
  });
});
