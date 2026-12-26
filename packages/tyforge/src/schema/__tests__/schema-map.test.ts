import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { SchemaBuilder } from "@tyforge/schema/schema-build";
import { isFailure } from "@tyforge/result/result";
import type { Result } from "@tyforge/result/result";
import type { Exceptions } from "@tyforge/exceptions/base.exceptions";
import type { IFieldConfig, ISchema } from "@tyforge/schema/schema-types";
import { FEmail } from "@tyforge/type-fields/identity/email.typefield";
import { FString } from "@tyforge/type-fields/primitive/string.typefield";

const nested = {
  users: {
    type: { name: { type: FString }, contact: { email: { type: FEmail } } },
    isMap: true,
    keyType: FEmail,
  },
} satisfies ISchema;
const flat = {
  labels: { type: FString, isMap: true, keyType: FEmail },
} satisfies ISchema;
const optional = {
  users: { ...nested.users, required: false },
} satisfies ISchema;
const list = {
  items: { type: { name: { type: FString } }, isArray: true },
} satisfies ISchema;

const user = (name: string) => ({ name, contact: { email: "x@test.com" } });
const modes = ["create", "assign"] as const;

function run(
  schema: ISchema,
  mode: "create" | "assign",
  input: unknown,
): Result<unknown, Exceptions> {
  const validator = SchemaBuilder.compile(schema);
  return Reflect.apply(validator[mode], validator, [input]);
}

function failedField(result: Result<unknown, Exceptions>): unknown {
  assert.ok(isFailure(result));
  return Reflect.get(result.error, "field");
}

for (const mode of modes) {
  describe(`isMap com schema aninhado (${mode})`, () => {
    it("valida cada valor e mantém as chaves", () => {
      const users = { "a@test.com": user("Ana"), "b@test.com": user("Bia") };
      const result = run(nested, mode, { users });

      if (isFailure(result)) throw result.error;
      assert.deepEqual(JSON.parse(JSON.stringify(result.value)), { users });
    });

    it("aceita mapa vazio", () => {
      assert.deepEqual(run(nested, mode, { users: {} }), {
        success: true,
        value: { users: {} },
      });
    });

    it("aponta a chave do valor que falhou, em qualquer profundidade", () => {
      const ok = user("Ana");
      const missing = { "a@test.com": ok, "b@test.com": { name: "Bia" } };
      const deep = {
        "a@test.com": ok,
        "b@test.com": { name: "Bia", contact: {} },
      };

      assert.equal(
        failedField(run(nested, mode, { users: missing })),
        "users.b@test.com.contact",
      );
      assert.equal(
        failedField(run(nested, mode, { users: deep })),
        "users.b@test.com.contact.email",
      );
    });

    it("recusa campo ausente, valor que não é objeto e valor nulo", () => {
      assert.equal(failedField(run(nested, mode, {})), "users");
      for (const users of ["x", 1, [user("Ana")]]) {
        assert.equal(failedField(run(nested, mode, { users })), "users");
      }
      for (const item of [null, "x"]) {
        assert.equal(
          failedField(run(nested, mode, { users: { "a@test.com": item } })),
          "users.a@test.com",
        );
      }
    });

    it("omite o mapa opcional ausente", () => {
      assert.deepEqual(run(optional, mode, {}), { success: true, value: {} });
    });

    it("descarta chaves perigosas", () => {
      const users: unknown = JSON.parse(
        '{"__proto__":{"name":"x"},"constructor":{},"prototype":{}}',
      );

      assert.deepEqual(run(nested, mode, { users }), {
        success: true,
        value: { users: {} },
      });
    });
  });

  describe(`caminho do erro em arrays de schemas (${mode})`, () => {
    it("aponta o item que falhou, não o primeiro", () => {
      const items = [{ name: "a" }, { name: "b" }, {}];

      assert.equal(failedField(run(list, mode, { items })), "items[2].name");
    });

    it("não reaproveita o caminho de uma execução anterior", () => {
      const validator = SchemaBuilder.compile(list);
      const call = (items: unknown): Result<unknown, Exceptions> =>
        Reflect.apply(validator[mode], validator, [{ items }]);

      assert.equal(failedField(call([{ name: "a" }, {}])), "items[1].name");
      assert.equal(failedField(call([{}])), "items[0].name");
    });
  });
}

describe("keyType do mapa", () => {
  it("recusa chave inválida em valor simples e em schema aninhado", () => {
    assert.equal(
      failedField(run(flat, "create", { labels: { bad: "x" } })),
      "labels.key(bad)",
    );
    assert.equal(
      failedField(run(nested, "create", { users: { bad: user("Ana") } })),
      "users.key(bad)",
    );
  });
});

describe("keyType padrão (FMapKey)", () => {
  const simple = { labels: { type: FString, isMap: true } } satisfies ISchema;
  const inner = {
    labels: { type: { name: { type: FString } }, isMap: true },
  } satisfies ISchema;
  const cases = [
    ["valor simples", simple, "x"],
    ["schema aninhado", inner, { name: "x" }],
  ] as const;
  const badKeys = [
    ["", ""],
    [" a", " a"],
    ["a\nb", "a\\u000ab"],
    ["a\u0000b", "a\\u0000b"],
    ["x".repeat(256), `${"x".repeat(64)}…`],
  ];

  for (const [label, schema, value] of cases) {
    it(`create() recusa só chave inválida em ${label}`, () => {
      const good = { labels: { "endereço.principal": value } };
      const result = run(schema, "create", good);

      if (isFailure(result)) throw result.error;
      assert.deepEqual(JSON.parse(JSON.stringify(result.value)), good);
      for (const [key, shown] of badKeys) {
        assert.equal(
          failedField(run(schema, "create", { labels: { [key]: value } })),
          `labels.key(${shown})`,
        );
      }
    });

    it(`assign() lê chaves já gravadas em ${label}`, () => {
      for (const [key] of badKeys) {
        const input = { labels: { [key]: value } };
        const result = run(schema, "assign", input);

        if (isFailure(result)) throw result.error;
        assert.deepEqual(JSON.parse(JSON.stringify(result.value)), input);
      }
    });
  }

  it("validate.assign full aplica as regras também no assign()", () => {
    const strict = {
      labels: { ...simple.labels, validate: { assign: "full" } },
    } satisfies ISchema;

    assert.equal(
      failedField(run(strict, "assign", { labels: { " a": "x" } })),
      "labels.key( a)",
    );
  });

  it("um keyType explícito substitui o padrão", () => {
    const custom = {
      labels: { ...simple.labels, keyType: FString },
    } satisfies ISchema;

    assert.equal(
      run(custom, "create", { labels: { "a\nb": "x" } }).success,
      true,
    );
  });

  it("keyType inválido lança erro no primeiro uso", () => {
    for (const keyType of [null, "FString", {}, 1]) {
      for (const type of [FString, { name: { type: FString } }]) {
        const schema = { labels: { type, isMap: true, keyType } };

        assert.throws(
          () =>
            Reflect.apply(SchemaBuilder.compile, SchemaBuilder, [
              schema,
            ]).create({ labels: {} }),
          /Invalid keyType at path: labels/,
        );
      }
    }
  });

  it("a tipagem dispensa keyType com isMap e o proíbe sem isMap", () => {
    type TAccepts<T> = T extends IFieldConfig ? true : false;
    type TString = typeof FString;

    const withoutKey: TAccepts<{ type: TString; isMap: true }> = true;
    const withKey: TAccepts<{ type: TString; isMap: true; keyType: TString }> =
      true;
    const keyOnly: TAccepts<{ type: TString; keyType: TString }> = false;

    assert.deepEqual([withoutKey, withKey, keyOnly], [true, true, false]);
  });
});

describe("chave no caminho do erro", () => {
  it("escapa e corta a chave também quando o valor é o inválido", () => {
    const schema = {
      labels: { type: FString, isMap: true },
    } satisfies ISchema;
    const cases = [
      ["a\r\nb", "labels.a\\u000d\\u000ab"],
      ["a\u2028b", "labels.a\\u2028b"],
      ["x".repeat(64), `labels.${"x".repeat(64)}`],
      ["x".repeat(65), `labels.${"x".repeat(64)}…`],
    ];

    for (const [key, path] of cases) {
      const result = run(schema, "assign", { labels: { [key]: 1 } });

      assert.equal(failedField(result), path);
    }
  });
});
