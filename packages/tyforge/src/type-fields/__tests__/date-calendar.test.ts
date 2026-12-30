import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { ToolParse } from "@tyforge/tools";
import {
  FDateISOCompact,
  FDateISODate,
  FDateTimeISOCompact,
  FDateTimeISOFullCompact,
  FDateTimeISOZ,
  FDateTimeISOZMillis,
} from "@tyforge/type-fields/primitive/date.typefield";

const compact = (day: string): string => day.replace(/-/g, "");

const kinds = [
  { type: FDateISODate, write: (day: string) => day },
  { type: FDateISOCompact, write: compact },
  { type: FDateTimeISOZ, write: (day: string) => `${day}T10:00:00Z` },
  { type: FDateTimeISOZMillis, write: (day: string) => `${day}T10:00:00.000Z` },
  {
    type: FDateTimeISOCompact,
    write: (day: string) => `${compact(day)}T100000`,
  },
  {
    type: FDateTimeISOFullCompact,
    write: (day: string) => `${compact(day)}100000`,
  },
];

const missingDays = [
  "2026-02-29",
  "2026-02-30",
  "2026-02-31",
  "2024-02-30",
  "2025-02-29",
  "1900-02-29",
  "2026-04-31",
  "2026-06-31",
  "2026-09-31",
  "2026-11-31",
  "2026-01-32",
  "2026-01-00",
  "2026-00-10",
  "2026-13-01",
];

const existingDays = [
  "2026-01-31",
  "2026-02-28",
  "2024-02-29",
  "2000-02-29",
  "2026-03-31",
  "2026-04-30",
  "2026-05-31",
  "2026-06-30",
  "2026-07-31",
  "2026-08-31",
  "2026-09-30",
  "2026-10-31",
  "2026-11-30",
  "2026-12-31",
];

describe("dias que não existem no mês", () => {
  for (const { type, write } of kinds) {
    for (const day of missingDays) {
      it(`${type.name} recusa ${day}`, () => {
        const raw = write(day);
        const created = type.create(raw, "due");
        assert.equal(created.success, false);
        if (!created.success) assert.equal(created.error.field, "due");
        assert.equal(type.assign<string>(raw).success, false);
      });
    }

    for (const day of existingDays) {
      it(`${type.name} aceita ${day}`, () => {
        for (const result of [
          type.create(write(day)),
          type.assign<string>(write(day)),
        ]) {
          if (!result.success) throw result.error;
          assert.equal(result.value.getValue().toISOString().slice(0, 10), day);
        }
      });
    }
  }

  it("24:00:00 continua sendo a meia-noite do dia seguinte", () => {
    const date = FDateTimeISOZ.create("2026-02-28T24:00:00Z");
    if (!date.success) throw date.error;
    assert.equal(date.value.toString(), "2026-03-01T00:00:00.000Z");
  });
});

describe("ToolParse.dateISO8601.parseDateTime", () => {
  const invalid = [
    "2026-02-30",
    "2026-02-30T10:00:00",
    "2026-04-31T10:00:00Z",
    "2026-02-29T23:00:00-03:00",
    "+002026-02-30T10:00:00Z",
  ];
  for (const raw of invalid) {
    it(`recusa ${raw}`, () => {
      assert.equal(ToolParse.dateISO8601.parseDateTime(raw).success, false);
    });
  }

  it("aceita um dia válido que muda ao ser convertido para UTC", () => {
    const date = ToolParse.dateISO8601.parseDateTime(
      "2024-02-29T23:00:00-03:00",
    );
    if (!date.success) throw date.error;
    assert.equal(date.value.toISOString(), "2024-03-01T02:00:00.000Z");
  });

  it("aceita o ano expandido", () => {
    const date = ToolParse.dateISO8601.parseDateTime("+002024-02-29T10:00:00Z");
    if (!date.success) throw date.error;
    assert.equal(date.value.toISOString(), "2024-02-29T10:00:00.000Z");
  });
});
