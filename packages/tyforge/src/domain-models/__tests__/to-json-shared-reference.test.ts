import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import { ClassDomainModels } from "@tyforge/domain-models/class-domain-models.base";
import { ValueObject } from "@tyforge/domain-models/value-object.base";
import type { Exceptions } from "@tyforge/exceptions/base.exceptions";
import { isFailure, ok } from "@tyforge/result/result";
import type { Result } from "@tyforge/result/result";
import { SchemaBuilder } from "@tyforge/schema/schema-build";
import type {
  InferJson,
  InferProps,
  ISchema,
} from "@tyforge/schema/schema-types";
import { FBoolean } from "@tyforge/type-fields/primitive/boolean.typefield";
import { FDateTimeISOZ } from "@tyforge/type-fields/primitive/date.typefield";
import { FInt } from "@tyforge/type-fields/primitive/int.typefield";
import { FString } from "@tyforge/type-fields/primitive/string.typefield";

const addressSchema = {
  city: { type: FString },
} satisfies ISchema;

type TAddressProps = InferProps<typeof addressSchema>;
type TAddressJson = InferJson<typeof addressSchema>;

const addressValidator = SchemaBuilder.compile(addressSchema);

class Address
  extends ValueObject<TAddressProps, TAddressJson>
  implements TAddressProps
{
  readonly city: FString;

  protected readonly _classInfo = {
    name: "Address",
    version: "1.0.0",
    description: "Endereço",
  };

  private constructor(props: TAddressProps) {
    super();
    this.city = props.city;
  }

  static create<T = TAddressJson>(
    raw: T,
    fieldPath = "Address",
  ): Result<Address, Exceptions> {
    const result = addressValidator.create(raw, fieldPath);
    if (isFailure(result)) return result;
    return ok(new Address(result.value));
  }

  static assign<T = TAddressJson>(
    raw: T,
    fieldPath = "Address",
  ): Result<Address, Exceptions> {
    const result = addressValidator.assign(raw, fieldPath);
    if (isFailure(result)) return result;
    return ok(new Address(result.value));
  }
}

const orderSchema = {
  urgent: { type: FBoolean },
  gift: { type: FBoolean },
  createdAt: { type: FDateTimeISOZ },
  updatedAt: { type: FDateTimeISOZ },
  tags: { type: FString, isArray: true },
  billing: { type: Address },
  shipping: { type: Address },
  sender: { name: { type: FString } },
  receiver: { name: { type: FString } },
} satisfies ISchema;

type TOrderProps = InferProps<typeof orderSchema>;
type TOrderJson = InferJson<typeof orderSchema>;

class Order
  extends ValueObject<TOrderProps, TOrderJson>
  implements TOrderProps
{
  readonly urgent: TOrderProps["urgent"];
  readonly gift: TOrderProps["gift"];
  readonly createdAt: TOrderProps["createdAt"];
  readonly updatedAt: TOrderProps["updatedAt"];
  readonly tags: TOrderProps["tags"];
  readonly billing: TOrderProps["billing"];
  readonly shipping: TOrderProps["shipping"];
  readonly sender: TOrderProps["sender"];
  readonly receiver: TOrderProps["receiver"];

  protected readonly _classInfo = {
    name: "Order",
    version: "1.0.0",
    description: "Pedido",
  };

  private constructor(props: TOrderProps) {
    super();
    this.urgent = props.urgent;
    this.gift = props.gift;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.tags = props.tags;
    this.billing = props.billing;
    this.shipping = props.shipping;
    this.sender = props.sender;
    this.receiver = props.receiver;
  }

  static create(props: TOrderProps): Order {
    return new Order(props);
  }
}

const text = (value: string) => FString.createOrThrow(value);
const yes = () => FBoolean.createOrThrow(true);
const date = () =>
  FDateTimeISOZ.createOrThrow(new Date("2026-05-27T12:00:00.000Z"));

function recife(): Address {
  const address = Address.create({ city: "Recife" });
  if (isFailure(address)) throw address.error;
  return address.value;
}

/** An order in which every field has an instance of its own. */
function makeOrder(changes: Partial<TOrderProps> = {}): Order {
  return Order.create({
    urgent: yes(),
    gift: yes(),
    createdAt: date(),
    updatedAt: date(),
    tags: [text("a"), text("a")],
    billing: recife(),
    shipping: recife(),
    sender: { name: text("Ana") },
    receiver: { name: text("Ana") },
    ...changes,
  });
}

const orderJson = {
  urgent: true,
  gift: true,
  createdAt: "2026-05-27T12:00:00.000Z",
  updatedAt: "2026-05-27T12:00:00.000Z",
  tags: ["a", "a"],
  billing: { city: "Recife" },
  shipping: { city: "Recife" },
  sender: { name: "Ana" },
  receiver: { name: "Ana" },
};

describe("toJSON() com a mesma instância em mais de um lugar", () => {
  it("instâncias separadas: referência para os demais casos", () => {
    assert.deepEqual(makeOrder().toJSON(), orderJson);
  });

  it("mantém um TypeField usado em dois campos", () => {
    const same = yes();
    const order = makeOrder({ urgent: same, gift: same });

    assert.deepEqual(order.toJSON(), orderJson);
  });

  it("mantém uma data usada em dois campos, nos dois formatos", () => {
    const same = date();
    const order = makeOrder({ createdAt: same, updatedAt: same });
    const native = new Date("2026-05-27T12:00:00.000Z");

    assert.deepEqual(order.toJSON(), orderJson);
    assert.deepEqual(order.serialize("public", { date: "date" }), {
      ...orderJson,
      createdAt: native,
      updatedAt: native,
    });
  });

  it("mantém um TypeField repetido no mesmo array", () => {
    const same = text("a");

    assert.deepEqual(makeOrder({ tags: [same, same] }).toJSON(), orderJson);
  });

  it("mantém um TypeField usado em níveis diferentes", () => {
    const same = text("Ana");
    const order = makeOrder({ tags: [same], sender: { name: same } });

    assert.deepEqual(order.toJSON(), {
      ...orderJson,
      tags: ["Ana"],
    });
  });

  it("mantém um domain model usado em dois campos", () => {
    const same = recife();
    const order = makeOrder({ billing: same, shipping: same });

    assert.deepEqual(order.toJSON(), orderJson);
  });

  it("mantém um objeto simples usado em dois campos", () => {
    const same = { name: text("Ana") };
    const order = makeOrder({ sender: same, receiver: same });

    assert.deepEqual(order.toJSON(), orderJson);
  });

  it("equals() não depende de a instância ser compartilhada", () => {
    const same = yes();
    const shared = makeOrder({ urgent: same, gift: same });
    const other = makeOrder({ gift: FBoolean.createOrThrow(false) });

    assert.equal(shared.equals(makeOrder()), true);
    assert.equal(shared.equals(other), false);
  });
});

describe("InferJson", () => {
  const roomSchema = { id: { type: FInt } } satisfies ISchema;

  class Room extends ValueObject<
    InferProps<typeof roomSchema>,
    InferJson<typeof roomSchema>
  > {
    // Not an entity id, so InferJson has to read the JSON from toJSON().
    readonly id: FInt;

    protected readonly _classInfo = {
      name: "Room",
      version: "1.0.0",
      description: "Sala",
    };

    private constructor(props: InferProps<typeof roomSchema>) {
      super();
      this.id = props.id;
    }

    static create<T = InferJson<typeof roomSchema>>(
      raw: T,
      fieldPath = "Room",
    ): Result<Room, Exceptions> {
      const result = SchemaBuilder.compile(roomSchema).create(raw, fieldPath);
      if (isFailure(result)) return result;
      return ok(new Room(result.value));
    }
  }

  it("infere o JSON de um value object com id próprio", () => {
    const bookingSchema = { room: { type: Room } } satisfies ISchema;

    // Does not compile if the room is inferred as unknown.
    const booking: InferJson<typeof bookingSchema> = { room: { id: 7 } };
    const roomId: number | string = booking.room.id;

    assert.equal(roomId, 7);
  });
});

describe("toPrimitives()", () => {
  it("mantém um TypeField usado em duas chaves", () => {
    const same = yes();

    assert.deepEqual(
      ClassDomainModels.toPrimitives({ urgent: same, gift: same }, "public"),
      { urgent: true, gift: true },
    );
  });

  it("corta a referência circular entre objetos simples", () => {
    const parent: Record<string, unknown> = { name: text("parent") };
    parent["child"] = { name: text("child"), parent };

    assert.deepEqual(ClassDomainModels.toPrimitives(parent, "public"), {
      name: "parent",
      child: { name: "child", parent: undefined },
    });
  });

  it("corta a referência circular que passa por um array", () => {
    const parent: Record<string, unknown> = { name: text("parent") };
    parent["children"] = [{ name: text("child"), parent }];

    assert.deepEqual(ClassDomainModels.toPrimitives(parent, "public"), {
      name: "parent",
      children: [{ name: "child", parent: undefined }],
    });
  });

  it("omite campo undefined em qualquer nível", () => {
    const input = { a: undefined, nested: { b: undefined, c: yes() } };

    assert.deepEqual(ClassDomainModels.toPrimitives(input, "public"), {
      nested: { c: true },
    });
  });
});
