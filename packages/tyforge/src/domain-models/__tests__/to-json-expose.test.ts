import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { ClassDomainModels } from "@tyforge/domain-models/class-domain-models.base";
import { DomainEvent } from "@tyforge/domain-models/domain-event.base";
import { Paginated } from "@tyforge/common/paginated";
import { ValueObject } from "@tyforge/domain-models/value-object.base";
import { isFailure } from "@tyforge/result/result";
import type { ISchema } from "@tyforge/schema/schema-types";
import { FPassword } from "@tyforge/type-fields/security/password.typefield";
import { FDateISODate } from "@tyforge/type-fields/primitive/date.typefield";
import { FString } from "@tyforge/type-fields/primitive/string.typefield";

const secret = () => ({
  type: FPassword,
  expose: "redacted" as const,
});
const PASSWORD = "Abcdef1!xyz";
const password = (value = PASSWORD) => FPassword.createOrThrow(value);

class Login extends ValueObject<object, object> {
  protected readonly _classInfo = {
    name: "Login",
    version: "1.0.0",
    description: "Login",
  };
  protected readonly _schema = {
    name: { type: FString },
    pass: secret(),
    email: { type: FString, expose: "private" },
  } satisfies ISchema;
  readonly name = FString.createOrThrow("Ana");
  readonly pass: FPassword;
  readonly email = FString.createOrThrow("ana@test.com");

  private constructor(value?: string) {
    super();
    this.pass = password(value);
  }

  static create(value?: string): Login {
    return new Login(value);
  }
}

class Account extends ValueObject<object, object> {
  protected readonly _classInfo = {
    name: "Account",
    version: "1.0.0",
    description: "Conta",
  };
  protected readonly _schema = {
    inline: { pass: secret() },
    typed: { type: { pass: secret() } },
    list: { type: { pass: secret() }, isArray: true },
    shorthand: [{ type: { pass: secret() } }],
    map: { type: { pass: secret() }, isMap: true, keyType: FString },
    hidden: { type: { pass: secret() }, expose: "private" },
    absent: { type: { pass: secret() }, required: false },
  } satisfies ISchema;
  readonly inline = { pass: password() };
  readonly typed = { pass: password() };
  readonly list = [{ pass: password() }];
  readonly shorthand = [{ pass: password() }];
  readonly map = { ana: { pass: password() }, pass: { pass: password() } };
  readonly hidden = { pass: password() };
  readonly absent: { pass: FPassword } | undefined = undefined;
  readonly login: Login | undefined;

  private constructor(login?: Login) {
    super();
    this.login = login;
  }

  static create(login?: Login): Account {
    return new Account(login);
  }
}

class EventLogin extends DomainEvent<{ login: Login }> {
  protected readonly _classInfo = {
    name: "EventLogin",
    version: "1.0.0",
    description: "Login criado",
  };
  readonly queueName = FString.createOrThrow("logins");

  static create(login: Login): EventLogin {
    return new EventLogin("login.created", { login });
  }
}

class Birth extends ValueObject<object, object> {
  protected readonly _classInfo = {
    name: "Birth",
    version: "1.0.0",
    description: "Nascimento",
  };
  readonly day = FDateISODate.createOrThrow(new Date("2026-05-27"));

  private constructor() {
    super();
  }

  static create(): Birth {
    return new Birth();
  }
}

class Node extends ValueObject<object, object> {
  protected readonly _classInfo = {
    name: "Node",
    version: "1.0.0",
    description: "Nó",
  };
  next: Node | undefined;
  readonly name: FString;

  private constructor(name: string) {
    super();
    this.name = FString.createOrThrow(name);
  }

  static create(name: string): Node {
    return new Node(name);
  }
}

const masked = { pass: "[REDACTED]" };
const open = { pass: PASSWORD };
const publicLogin = {
  name: "Ana",
  pass: "[REDACTED]",
  email: "[REDACTED]",
};
const privateLogin = { ...publicLogin, email: "ana@test.com" };
const fullLogin = { ...privateLogin, pass: PASSWORD };

describe("expose em schemas aninhados", () => {
  it("redige objeto inline, { type }, array, atalho [config] e mapa", () => {
    assert.deepEqual(Account.create().toJSON(), {
      inline: masked,
      typed: masked,
      list: [masked],
      shorthand: [masked],
      map: { ana: masked, pass: masked },
      hidden: "[REDACTED]",
    });
  });

  it("mostra tudo no nível redacted", () => {
    assert.deepEqual(Account.create().serialize("redacted"), {
      inline: open,
      typed: open,
      list: [open],
      shorthand: [open],
      map: { ana: open, pass: open },
      hidden: open,
    });
  });

  it("no private abre o campo private e mantém o redacted interno", () => {
    assert.deepEqual(Account.create().serialize("private"), {
      inline: masked,
      typed: masked,
      list: [masked],
      shorthand: [masked],
      map: { ana: masked, pass: masked },
      hidden: masked,
    });
  });
});

describe("exposeLevel em domain model aninhado", () => {
  const levels = [
    ["public", publicLogin],
    ["private", privateLogin],
    ["redacted", fullLogin],
  ] as const;

  for (const [level, expected] of levels) {
    it(`repassa o nível ${level}`, () => {
      const json = Account.create(Login.create()).serialize(level);

      assert.deepEqual(Reflect.get(json, "login"), expected);
    });
  }
});

describe("nível de exposição desconhecido", () => {
  // "constructor" exists in every object, so a plain lookup would accept it.
  for (const level of ["admin", "", "0", "constructor", undefined, null, 3]) {
    it(`${JSON.stringify(level)} vale como public`, () => {
      const account = Account.create(Login.create());
      const json = Reflect.apply(account.serialize, account, [level]);

      assert.deepEqual(json, account.toJSON());
      assert.deepEqual(Reflect.get(json, "login"), publicLogin);
    });
  }
});

describe("exposeLevel obrigatório", () => {
  type TLevelArg = Parameters<Login["serialize"]>[0];
  type TPrimitivesArg = Parameters<typeof ClassDomainModels.toPrimitives>[1];
  type TIsRequired<T> = undefined extends T ? false : true;

  it("não compila sem o nível", () => {
    const serialize: TIsRequired<TLevelArg> = true;
    const toPrimitives: TIsRequired<TPrimitivesArg> = true;

    assert.ok(serialize && toPrimitives);
  });

  it("toPrimitives() repassa o nível ao domain model aninhado", () => {
    const login = Login.create();

    assert.deepEqual(ClassDomainModels.toPrimitives({ login }, "redacted"), {
      login: fullLogin,
    });
    assert.deepEqual(ClassDomainModels.toPrimitives({ login }, "public"), {
      login: publicLogin,
    });
  });
});

describe("JSON.stringify()", () => {
  it("é público na raiz, em objeto e em array", () => {
    const login = Login.create();

    assert.deepEqual(JSON.parse(JSON.stringify(login)), publicLogin);
    assert.deepEqual(JSON.parse(JSON.stringify({ login, public: login })), {
      login: publicLogin,
      public: publicLogin,
    });
    assert.deepEqual(JSON.parse(JSON.stringify([login])), [publicLogin]);
  });

  it("mantém os campos públicos de Paginated e DomainEvent", () => {
    const login = Login.create();
    const page = Paginated.create({
      items: [login],
      totalItems: 1,
      page: 1,
      pageSize: 10,
    });
    if (isFailure(page)) throw page.error;
    const event = EventLogin.create(login);

    assert.deepEqual(JSON.parse(JSON.stringify(page.value)), {
      items: [publicLogin],
      totalItems: 1,
      totalPages: 1,
      page: 1,
      pageSize: 10,
    });
    assert.deepEqual(JSON.parse(JSON.stringify(event)), {
      id: event.id.getValue(),
      eventName: "login.created",
      occurredAt: event.occurredAt.toString(),
      version: "1.0.0",
      queueName: "logins",
      payload: { login: publicLogin },
    });
  });

  it("não lê o nome da chave como nível de exposição", () => {
    const login = Login.create();

    assert.deepEqual(
      JSON.parse(JSON.stringify({ private: login, redacted: login })),
      { private: publicLogin, redacted: publicLogin },
    );
  });

  it("toJSON() ignora argumentos e continua público", () => {
    const login = Login.create();
    const calls = [["redacted"], [{ date: "string" }, "redacted"], ["private"]];

    for (const args of calls) {
      assert.deepEqual(Reflect.apply(login.toJSON, login, args), publicLogin);
    }
  });

  it("toJSON() não aceita argumentos em tempo de compilação", () => {
    const count: Parameters<Login["toJSON"]>["length"] = 0;

    assert.equal(count, 0);
  });

  it("dá o mesmo resultado na raiz, em objeto e em array", () => {
    const event = Birth.create();
    const expected = { day: "2026-05-27" };

    assert.deepEqual(JSON.parse(JSON.stringify(event)), expected);
    assert.deepEqual(JSON.parse(JSON.stringify({ event })), {
      event: expected,
    });
    assert.deepEqual(JSON.parse(JSON.stringify([event, event])), [
      expected,
      expected,
    ]);
  });
});

describe("equals() com campos redacted", () => {
  it("distingue valores redacted diferentes, direto e aninhado", () => {
    const one = Login.create();
    const other = Login.create("Zyxwvu9@abc");

    assert.equal(one.equals(other), false);
    assert.equal(Account.create(one).equals(Account.create(other)), false);
  });

  it("iguala valores redacted iguais", () => {
    assert.equal(Login.create().equals(Login.create()), true);
  });
});

describe("referência circular", () => {
  it("corta o ciclo entre domain models", () => {
    const first = Node.create("a");
    const second = Node.create("b");
    first.next = second;
    second.next = first;
    const expected = { name: "a", next: { name: "b", next: undefined } };

    assert.deepEqual(first.toJSON(), expected);
    // The second call proves that no ancestor is left behind.
    assert.deepEqual(first.toJSON(), expected);
  });

  it("corta o array que contém a si mesmo", () => {
    const items: unknown[] = [FString.createOrThrow("x")];
    items.push(items);

    assert.deepEqual(ClassDomainModels.toPrimitives(items, "public"), [
      "x",
      undefined,
    ]);
  });

  it("não deixa resíduo quando a serialização lança erro", () => {
    let fail = true;
    const input = {
      child: {
        toJSON() {
          if (fail) throw new Error("boom");
          return "ok";
        },
      },
    };

    assert.throws(
      () => ClassDomainModels.toPrimitives(input, "public"),
      /boom/,
    );
    fail = false;
    assert.deepEqual(ClassDomainModels.toPrimitives(input, "public"), {
      child: "ok",
    });
  });
});
