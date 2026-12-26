import { afterEach, describe, it } from "node:test";
import { strict as assert } from "node:assert";
import {
  FDateTimeISOCompact,
  FDateTimeISOFullCompact,
} from "@tyforge/type-fields/primitive/date.typefield";

const originalZone = process.env["TZ"];
const zones = ["UTC", "America/Sao_Paulo", "Asia/Tokyo"];
const cases = [
  { type: FDateTimeISOCompact, raw: "20260527T223015" },
  { type: FDateTimeISOFullCompact, raw: "20260527223015" },
];

describe("data e hora compactas", () => {
  afterEach(() => {
    if (originalZone === undefined) delete process.env["TZ"];
    else process.env["TZ"] = originalZone;
  });

  for (const zone of zones) {
    for (const { type, raw } of cases) {
      it(`${type.name} lê e escreve em UTC-3 com o servidor em ${zone}`, () => {
        process.env["TZ"] = zone;
        const date = type.create(raw);
        if (!date.success) throw date.error;

        // 22:30 in UTC-3 falls on the next day in UTC.
        const instant = date.value.getValue().toISOString();
        assert.equal(instant, "2026-05-28T01:30:15.000Z");
        assert.equal(date.value.toString(), raw);
        assert.equal(date.value.formatted(), "05/27/2026, 10:30 PM");

        const reloaded = type.assign<string>(date.value.toString());
        if (!reloaded.success) throw reloaded.error;
        assert.equal(reloaded.value.getValue().toISOString(), instant);
      });
    }
  }

  it("FDateTimeISOCompact também lê a hora com separadores", () => {
    const date = FDateTimeISOCompact.create("20260527T22:30:15");
    if (!date.success) throw date.error;

    assert.equal(date.value.toString(), "20260527T223015");
  });

  it("recusa formatos inválidos", () => {
    const invalid = [
      "20260527T22:3015",
      "20260527223015",
      "20260527T2230",
      "20260527T250000",
      "20261327T100000",
      "20260527T223015Z",
    ];
    for (const raw of invalid) {
      assert.equal(FDateTimeISOCompact.create(raw).success, false, raw);
    }
    assert.equal(
      FDateTimeISOFullCompact.create("20260527T223015").success,
      false,
    );
    assert.equal(
      FDateTimeISOFullCompact.create("20260527256000").success,
      false,
    );
  });
});
