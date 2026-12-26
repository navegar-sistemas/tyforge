import { afterEach, describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { createParallelProcessor } from "@tyforge/schema/batch-parallel";
import { decodeSchema, encodeSchema } from "@tyforge/schema/batch-schema-codec";
import { SchemaBuilder } from "@tyforge/schema/schema-build";
import type { IBatchCreateResult, ISchema } from "@tyforge/schema/schema-types";
import { TypeField } from "@tyforge/type-fields/_base/type-field.base";
import { FBankCode } from "@tyforge/type-fields/banking/bank-code.typefield";
import { FCurrency } from "@tyforge/type-fields/banking/currency.typefield";
import { FEmail } from "@tyforge/type-fields/identity/email.typefield";
import {
  FDateISODate,
  FDateTimeISOCompact,
} from "@tyforge/type-fields/primitive/date.typefield";
import { FJson } from "@tyforge/type-fields/primitive/json.typefield";
import { FString } from "@tyforge/type-fields/primitive/string.typefield";

const email = { mail: { type: FEmail } } satisfies ISchema;
const good = { mail: "a@test.com" };
const bad = { mail: "ruim" };

const cases: [string, ISchema, unknown, unknown][] = [
  ["objeto inline", { v: email }, good, bad],
  ["{ type } aninhado", { v: { type: email } }, good, bad],
  ["array aninhado", { v: { type: email, isArray: true } }, [good], [bad]],
  ["atalho [config]", { v: [{ type: email }] }, [good], [good, bad]],
  ["array simples", { v: { type: FEmail, isArray: true } }, [], ["ruim"]],
  [
    "mapa simples",
    { v: { type: FString, isMap: true } },
    { a: "x" },
    { a: "" },
  ],
  ["chave de mapa", { v: { type: FString, isMap: true } }, {}, { " a": "x" }],
  [
    "keyType de mapa",
    { v: { type: FString, isMap: true, keyType: FEmail } },
    { "a@test.com": "x" },
    { a: "x" },
  ],
  [
    "mapa aninhado",
    { v: { type: email, isMap: true } },
    { a: good },
    { a: bad },
  ],
  [
    "validate por campo",
    { v: { type: FEmail, validate: { create: "type" } } },
    "ruim",
    1,
  ],
  [
    "validate no atalho [config]",
    { v: [{ type: FEmail, validate: { create: "type" } }] },
    ["ruim"],
    [1],
  ],
  [
    "validate.assign mais rígido que o create",
    { v: { type: FEmail, validate: { create: "type", assign: "full" } } },
    "ruim",
    1,
  ],
  ["FCurrency", { v: { type: FCurrency } }, 1.5, "x"],
  [
    "FCurrency com validate.assign full",
    { v: { type: FCurrency, validate: { assign: "full" } } },
    1.5,
    "x",
  ],
  ["FEmail normalizado", { v: { type: FEmail } }, " A@Test.com ", "x"],
  ["FJson", { v: { type: FJson } }, { a: [1, { b: null }] }, 1],
  ["campo opcional", { v: { type: FEmail, required: false } }, undefined, "x"],
];

function summary(result: IBatchCreateResult<ISchema>): unknown {
  return JSON.parse(
    JSON.stringify({
      ok: result.ok,
      errors: result.errors.map(({ index, error }) => ({
        index,
        field: Reflect.get(error, "field"),
        detail: error.detail,
      })),
    }),
  );
}

async function both(schema: ISchema, items: unknown[]) {
  const validator = SchemaBuilder.compile(schema);
  const options = { concurrency: 2, chunkSize: 1 };
  // batchCreate() validates sequentially when a worker fails, which would hide
  // the failure. The direct call rejects instead.
  const processor = createParallelProcessor();
  assert.ok(processor);
  await processor.process(schema, items, options, (data) =>
    validator.assign<unknown>(data),
  );
  const parallel = summary(await validator.batchCreate(items, options));
  const sequential = await validator.batchCreate(items);
  return { parallel, sequential };
}

afterEach(() => {
  TypeField.configure({ create: "full", assign: "type", localeRegion: "us" });
});

describe("batchCreate paralelo igual ao sequencial", () => {
  for (const [label, schema, valid, invalid] of cases) {
    it(label, async () => {
      const { parallel, sequential } = await both(schema, [
        { v: valid },
        { v: invalid },
      ]);

      assert.deepEqual(parallel, summary(sequential));
      assert.equal(sequential.ok.length, 1);
      assert.equal(sequential.errors[0].index, 1);
    });
  }

  it("respeita os níveis de TypeField.configure()", async () => {
    TypeField.configure({ create: "type" });
    const { parallel, sequential } = await both({ v: { type: FEmail } }, [
      { v: "ruim" },
    ]);

    assert.equal(sequential.ok.length, 1);
    assert.deepEqual(parallel, summary(sequential));
  });

  it("não converte de novo o valor com assign global em full", async () => {
    TypeField.configure({ assign: "full" });
    const { parallel, sequential } = await both({ v: { type: FCurrency } }, [
      { v: 1.5 },
    ]);

    assert.deepEqual(parallel, { ok: [{ v: 150 }], errors: [] });
    assert.deepEqual(parallel, summary(sequential));
    assert.equal(TypeField.assignLevel, "full");
  });

  it("reconstrói instâncias com o valor convertido pelo create()", async () => {
    const schema = {
      price: { type: FCurrency },
      prices: { type: FCurrency, isArray: true },
      totals: { type: { sum: { type: FCurrency } }, isMap: true },
      day: { type: FDateISODate },
      at: { type: FDateTimeISOCompact },
    } satisfies ISchema;
    const items = [
      {
        price: 1.5,
        prices: [0.1, 1234.56],
        totals: { a: { sum: 19.99 } },
        day: "2026-05-27",
        at: "20260527T223015",
      },
    ];
    const { parallel, sequential } = await both(schema, items);
    const { ok } = await SchemaBuilder.compile(schema).batchCreate(items, {
      concurrency: 2,
    });

    assert.deepEqual(parallel, summary(sequential));
    assert.ok(ok[0].price instanceof FCurrency);
    assert.equal(ok[0].price.getValue(), 150);
    assert.equal(ok[0].prices[1].getValue(), 123456);
    assert.equal(ok[0].totals["a"].sum.getValue(), 1999);
    assert.equal(ok[0].day.toString(), "2026-05-27");
    assert.equal(ok[0].at.toString(), "20260527T223015");
  });

  it("respeita o locale de TypeField.configure()", async () => {
    const items = [{ v: "12345678" }, { v: "123" }, { v: "021000021" }];
    const schema = { v: { type: FBankCode } } satisfies ISchema;
    const us = await both(schema, items);
    TypeField.configure({ localeRegion: "br" });
    const br = await both(schema, items);

    assert.deepEqual(us.parallel, summary(us.sequential));
    assert.deepEqual(br.parallel, summary(br.sequential));
    assert.notDeepEqual(us.parallel, br.parallel);
  });
});

describe("classe que o worker não conhece", () => {
  class Custom {
    static create = FEmail.create.bind(FEmail);
    static assign = FEmail.assign.bind(FEmail);
  }
  // Same name as a TyForge class, with stricter rules.
  const Impostor = {
    FString: class {
      static create = FEmail.create.bind(FEmail);
      static assign = FEmail.assign.bind(FEmail);
    },
  }.FString;

  for (const type of [Custom, Impostor]) {
    it(`${type.name} não vai ao worker, e o lote é validado`, async () => {
      const schema = { v: { type } } satisfies ISchema;
      const items = [{ v: "a@test.com" }, { v: "ruim" }];

      assert.throws(() => encodeSchema(schema), /sent to a worker: v/);
      const result = await SchemaBuilder.compile(schema).batchCreate(items, {
        concurrency: 2,
      });
      assert.equal(result.ok.length, 1);
      assert.equal(result.errors[0].index, 1);
    });
  }

  it("vale também para keyType e campos aninhados", () => {
    assert.throws(
      () =>
        encodeSchema({ m: { type: FString, isMap: true, keyType: Custom } }),
      /worker: m\.keyType/,
    );
    assert.throws(
      () => encodeSchema({ a: { b: { type: Custom } } }),
      /worker: a\.b/,
    );
  });

  it("o worker recusa um nome desconhecido", () => {
    const type = { kind: "typeField", name: "toString" } as const;

    assert.throws(
      () => decodeSchema([["v", { type, shape: "single" }]]),
      /Unknown TypeField: toString/,
    );
  });

  it("uma chave __proto__ não altera prototypes", () => {
    const type = { kind: "typeField", name: "FString" } as const;
    const schema = decodeSchema([["__proto__", { type, shape: "single" }]]);

    assert.equal(Object.getPrototypeOf(schema), Object.prototype);
    assert.ok(Object.hasOwn(schema, "__proto__"));
  });
});
