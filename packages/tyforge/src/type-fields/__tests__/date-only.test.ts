import { afterEach, describe, it } from "node:test";
import { strict as assert } from "node:assert";
import {
  FDateISOCompact,
  FDateISODate,
} from "@tyforge/type-fields/primitive/date.typefield";

const originalZone = process.env["TZ"];
// The Intl formatter is cached with the first zone. It must be west of UTC,
// where a missing `timeZone` shows the previous day.
const zones = ["America/Sao_Paulo", "UTC", "Asia/Tokyo"];
const kinds = [
  { name: "FDateISODate", type: FDateISODate, raw: "2026-05-27" },
  { name: "FDateISOCompact", type: FDateISOCompact, raw: "20260527" },
];

describe("data sem hora", () => {
  afterEach(() => {
    if (originalZone === undefined) delete process.env["TZ"];
    else process.env["TZ"] = originalZone;
  });

  for (const zone of zones) {
    for (const { name, type, raw } of kinds) {
      it(`${name} mantém o dia em ${zone}`, () => {
        process.env["TZ"] = zone;
        const date = type.create(raw);
        if (!date.success) throw date.error;

        assert.equal(date.value.toString(), raw);
        assert.equal(date.value.formatted("data"), raw);
        assert.equal(date.value.formatted(), "05/27/2026");

        const reloaded = type.assign<string>(date.value.toString());
        if (!reloaded.success) throw reloaded.error;
        assert.equal(reloaded.value.toString(), raw);
      });
    }
  }
});
