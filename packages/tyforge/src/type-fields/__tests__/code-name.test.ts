import { afterEach, describe, it } from "node:test";
import { strict as assert } from "node:assert";
import * as ts from "typescript";
import {
  FCodeNameCamelCase,
  FCodeNamePascalCase,
  FCodeNameUpperSnakeCase,
  TypeField,
} from "@tyforge/type-fields";
import { SchemaBuilder } from "@tyforge/schema";

const kinds = [
  {
    type: FCodeNamePascalCase,
    valid: ["User", "UserProfile", "FId", "HTTPServer", "Sha256", "A", "Class"],
    invalid: ["user", "User_Profile", "2User", "User Profile", "Usuário"],
  },
  {
    type: FCodeNameCamelCase,
    valid: ["user", "userId", "parseJSON", "line2", "a", "number", "className"],
    invalid: ["User", "user_name", "2lines", "user-name", "endereço", "$user"],
  },
  {
    type: FCodeNameUpperSnakeCase,
    valid: ["ACTIVE", "CREDIT_CARD", "HTTP_2", "A", "DELETE", "SHA256"],
    invalid: ["Active", "_ACTIVE", "ACTIVE_", "CREDIT__CARD", "2FA", "AÇÃO"],
  },
];

// The TypeScript scanner is the reference: it knows every word that the
// language reserves, so a word missing from the list fails here.
const languageReservedWords: string[] = [];
for (
  let kind = ts.SyntaxKind.FirstReservedWord;
  kind <= ts.SyntaxKind.LastFutureReservedWord;
  kind++
) {
  const word = ts.tokenToString(kind);
  if (word !== undefined) languageReservedWords.push(word);
}
const refusedWords = [
  ...languageReservedWords,
  "await",
  "eval",
  "arguments",
  "constructor",
];

describe("nomes de código", () => {
  const { createLevel } = TypeField;
  afterEach(() => TypeField.configure({ create: createLevel }));

  for (const { type, valid, invalid } of kinds) {
    for (const name of valid) {
      it(`${type.name} aceita ${name}`, () => {
        const created = type.create(name);
        if (!created.success) throw created.error;
        assert.equal(created.value.getValue(), name);
        assert.equal(created.value.toString(), name);
        assert.equal(created.value.formatted(), name);
        assert.equal(created.value.toJSON(), name);
        assert.equal(created.value.typeInference, type.name);
      });
    }

    for (const name of [...invalid, "", " ", "User Name\n", "a".repeat(256)]) {
      it(`${type.name} recusa ${JSON.stringify(name).slice(0, 20)}`, () => {
        const created = type.create(name, "model.name");
        assert.equal(created.success, false);
        if (!created.success) assert.equal(created.error.field, "model.name");
        assert.throws(() => type.createOrThrow(name));
      });
    }

    it(`${type.name} recusa valores que não são texto`, () => {
      for (const raw of [null, undefined, 1, {}, ["User"]]) {
        assert.equal(type.create<unknown>(raw).success, false);
        assert.equal(type.assign<unknown>(raw).success, false);
      }
    });

    it(`${type.name} recusa todas as palavras reservadas`, () => {
      for (const word of refusedWords) {
        assert.equal(type.create(word).success, false, word);
      }
    });

    it(`${type.name} só verifica o tipo no assign`, () => {
      const assigned = type.assign("legacy name");
      if (!assigned.success) throw assigned.error;
      assert.equal(assigned.value.getValue(), "legacy name");
    });

    it(`${type.name} respeita o nível "none"`, () => {
      TypeField.configure({ create: "none" });
      assert.equal(type.create("not a name").success, true);
    });
  }

  it("remove os espaços das pontas antes de validar", () => {
    const created = FCodeNamePascalCase.create(" User\n");
    if (!created.success) throw created.error;
    assert.equal(created.value.getValue(), "User");
    assert.equal(FCodeNameCamelCase.create(" return ").success, false);
  });

  it("a mensagem diz qual palavra é reservada", () => {
    const created = FCodeNameCamelCase.create("return");
    assert.equal(created.success, false);
    if (!created.success) {
      assert.equal(
        created.error.detail,
        'Name must not be the reserved word "return".',
      );
    }
  });

  it("funciona em um schema", () => {
    const validator = SchemaBuilder.compile({
      name: { type: FCodeNamePascalCase },
      keys: { type: FCodeNameUpperSnakeCase, isArray: true },
    });
    assert.equal(
      validator.create({ name: "Order", keys: ["PAID", "DELETE"] }).success,
      true,
    );
    const invalid = validator.create({ name: "Order", keys: ["PAID", "x"] });
    assert.equal(invalid.success, false);
  });
});
