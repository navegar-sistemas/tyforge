# Padrão ValueObject — TyForge

## O que é

ValueObject é um objeto imutável **sem identidade**. Dois ValueObjects com os mesmos valores são iguais (igualdade por valor, não por referência). ValueObjects compõem Aggregates e Entities — nunca existem sozinhos.

## Regras fundamentais

- **Sem identidade** — não tem `id`, não tem `FId`/`FIdSeq`
- **Imutável** — campos `readonly`, sem setters, sem mutação
- **Igualdade por valor** — `equals()` compara `serialize("redacted")`, com todos os campos (herdado da base)
- **Sem Repository** — ValueObject NÃO tem Repository próprio. Vive dentro de um Aggregate
- **Sem ciclo de vida** — não é criado/buscado/deletado independentemente. É parte de um Aggregate

## ValueObject vs Entity vs Aggregate

| | ValueObject | Entity | Aggregate |
|---|---|---|---|
| Identidade | Não tem | Tem (`id`) | Tem (`id`) — raiz |
| Igualdade | Por valor | Por id | Por id |
| Repository | Nunca | Nunca (vive no Aggregate) | Sempre |
| Mapper | Nunca próprio | Nunca próprio | Sempre |
| Ciclo de vida | Parte do Aggregate | Parte do Aggregate | Independente |
| Exemplo | Endereço, Dinheiro, Período | Item de pedido | Pedido, Usuário |

## Anatomia de um ValueObject

### 1. Schema + tipos inferidos

```typescript
import {
  ValueObject, SchemaBuilder,
  FString, FInt, FZipCode, FStateCode,
  isFailure, ok,
} from "tyforge";
import type {
  ISchema, InferProps, InferJson,
  Result, Exceptions,
} from "tyforge";

const addressSchema = {
  street: { type: FString },
  city: { type: FString },
  state: { type: FStateCode },
  zipCode: { type: FZipCode },
  number: { type: FInt },
  complement: { type: FString, required: false },
} satisfies ISchema;

type TAddressProps = InferProps<typeof addressSchema>;
type TAddressJson = InferJson<typeof addressSchema>;

const addressValidator =
  SchemaBuilder.compile(addressSchema);
```

### 2. Classe com `implements TProps`

```typescript
export class Address extends ValueObject<
  TAddressProps,
  TAddressJson
> implements TAddressProps {
  readonly street: FString;
  readonly city: FString;
  readonly state: FStateCode;
  readonly zipCode: FZipCode;
  readonly number: FInt;
  readonly complement: FString | undefined;

  protected readonly _classInfo = {
    name: "Address",
    version: "1.0.0",
    description: "Postal address",
  };

  private constructor(props: TAddressProps) {
    super();
    this.street = props.street;
    this.city = props.city;
    this.state = props.state;
    this.zipCode = props.zipCode;
    this.number = props.number;
    this.complement = props.complement;
  }

  static create(
    data: TAddressJson,
  ): Result<Address, Exceptions> {
    const result = addressValidator.create(data);
    if (isFailure(result)) return result;
    return ok(new Address(result.value));
  }

  static assign(
    data: TAddressJson,
  ): Result<Address, Exceptions> {
    const result = addressValidator.assign(data);
    if (isFailure(result)) return result;
    return ok(new Address(result.value));
  }
}
```

### 3. Uso dentro de um Aggregate

ValueObject é propriedade de um Aggregate:

```typescript
const customerSchema = {
  id: { type: FId, required: false },
  name: { type: FString },
  email: { type: FEmail },
  address: { type: Address },
} satisfies ISchema;

type TCustomerProps = InferProps<typeof customerSchema>;
type TCustomerJson = InferJson<typeof customerSchema>;

const customerValidator =
  SchemaBuilder.compile(customerSchema);

class Customer extends Aggregate<
  TCustomerProps,
  TCustomerJson
> implements TCustomerProps {
  readonly id: FId | undefined;
  readonly name: FString;
  readonly email: FEmail;
  readonly address: Address;

  protected readonly _classInfo = {
    name: "Customer",
    version: "1.0.0",
    description: "Customer",
  };

  private constructor(props: TCustomerProps) {
    super();
    this.id = props.id;
    this.name = props.name;
    this.email = props.email;
    this.address = props.address;
  }

  static create(data: {
    name: FString;
    email: FEmail;
    address: Address;
  }): Result<Customer, Exceptions> {
    return ok(new Customer({
      id: FId.generate(),
      ...data,
    }));
  }

  static assign(
    data: TCustomerJson,
  ): Result<Customer, Exceptions> {
    const result = customerValidator.assign(data);
    if (isFailure(result)) return result;
    return ok(new Customer(result.value));
  }
}
```

O `toJSON()` do Aggregate faz deep unwrap automaticamente — os campos do `Address` viram primitivos no JSON.

### 4. Igualdade por valor

```typescript
// FStateCode e FZipCode validam pela região configurada
TypeField.configure({ localeRegion: "br" });

const a1 = Address.create({
  street: "Rua X",
  city: "SP",
  state: "SP",
  zipCode: "01001000",
  number: 100,
});

const a2 = Address.create({
  street: "Rua X",
  city: "SP",
  state: "SP",
  zipCode: "01001000",
  number: 100,
});

const a3 = Address.create({
  street: "Rua Y",
  city: "RJ",
  state: "RJ",
  zipCode: "20040020",
  number: 200,
});

if (isSuccess(a1) && isSuccess(a2) && isSuccess(a3)) {
  // Mesmos valores = iguais
  a1.value.equals(a2.value); // true

  // Valores diferentes = não iguais
  a1.value.equals(a3.value); // false
}
```

## Quando usar ValueObject

**Usar ValueObject quando:**
- O conceito não tem identidade própria (endereço, período, dinheiro, coordenadas)
- Dois objetos com mesmos valores são intercambiáveis
- O objeto é parte de um Aggregate maior
- Não precisa ser buscado/persistido independentemente

**Usar Aggregate quando:**
- O conceito tem identidade própria (usuário, pedido, conta)
- Precisa de Repository para buscar/persistir
- É raiz de um bounded context

**Usar Entity quando:**
- Tem identidade mas vive dentro de um Aggregate
- Não tem Repository próprio (o Aggregate gerencia)
- Ex: `OrderItem` dentro de `Order`

## Erros comuns

### ValueObject com id

```typescript
// ❌ ERRADO — ValueObject não tem id
const schema = {
  id: { type: FId },
  street: { type: FString },
} satisfies ISchema;

class Address extends ValueObject<...> {
  readonly id: FId;
}

// ✅ CORRETO — sem id
const schema = {
  street: { type: FString },
  city: { type: FString },
} satisfies ISchema;
```

### ValueObject com Repository

```typescript
// ❌ ERRADO — ValueObject não tem Repository
class RepositoryAddress extends RepositoryRead<Address> {
  async findById(id) { ... }
}

// ✅ CORRETO — ValueObject vive no Aggregate
// Address é buscado junto com Customer
class RepositoryCustomer extends RepositoryCrud<Customer> {
  async findById(id: TEntityId) {
    const raw = await db.findById(id);
    if (!raw) return ok(null);
    // Customer.assign() hidrata Address internamente
    return this.mapper.toDomain(raw);
  }
}
```

### ValueObject com Mapper próprio

```typescript
// ❌ ERRADO — Mapper é por Aggregate
class MapperAddress implements IMapper<Address, TAddressJson> { }

// ✅ CORRETO — Mapper do Aggregate hidrata o VO
class MapperCustomer implements IMapper<Customer, TCustomerJson> {
  toDomain(raw: TCustomerJson) {
    // Customer.assign() chama Address.assign() internamente via schema
    return Customer.assign(raw);
  }
  // ... demais métodos de IMapper
}
```

### ValueObject criado fora de Aggregate

```typescript
// ❌ ERRADO — VO solto, sem Aggregate
const address = Address.create({ ... });
await repositoryAddress.create(address.value);

// ✅ CORRETO — VO é parte do Aggregate
const address = Address.create(dto.address);
if (isFailure(address)) return address;

const customer = Customer.create({
  name: dto.name,
  email: dto.email,
  address: address.value,
});
if (isFailure(customer)) return customer;
await repositoryCustomer.create(customer.value);
```

### Mutação de ValueObject

```typescript
// ❌ ERRADO — ValueObject é imutável
customer.address.street = newStreet;

// ✅ CORRETO — criar novo VO e novo Aggregate
const newAddress = Address.create({ ...newData });
if (isFailure(newAddress)) return newAddress;

// O id vem no spread, então a identidade do Customer é mantida
const updatedCustomer = Customer.create({
  ...customer,
  address: newAddress.value,
});
```

## Checklist

- [ ] Sem `id` (FId/FIdSeq)
- [ ] Schema com `satisfies ISchema`
- [ ] Tipos inferidos: `InferProps` + `InferJson`
- [ ] Constructor `private`
- [ ] `_classInfo` definido
- [ ] `implements TProps` com campos `readonly`
- [ ] Todos os campos são TypeFields (zero primitivos)
- [ ] `create()` valida com `validator.create()`
- [ ] `assign()` valida com `validator.assign()`
- [ ] Sem `toJSON()` override manual
- [ ] Sem Repository próprio
- [ ] Sem Mapper próprio
- [ ] Vive dentro de um Aggregate
- [ ] Sem sufixo `ValueObject` no nome da classe
- [ ] Nome em inglês

## Revisão obrigatória da codebase

Após ler este prompt, revise TODOS os ValueObjects do projeto:

1. Listar: `grep -rn "extends ValueObject" src/ --include="*.ts" -l`
2. Para cada ValueObject:
   - [ ] Sem `id` — se tem id, deveria ser Entity ou Aggregate
   - [ ] Sem Repository — se tem, deveria ser Aggregate
   - [ ] Sem Mapper — se tem, deveria ser Aggregate
   - [ ] É propriedade de algum Aggregate
   - [ ] Schema + tipos inferidos (não manuais)
   - [ ] Todos os campos são TypeFields
   - [ ] Constructor private, _classInfo presente
3. Corrigir diretamente
4. Rodar `npm run typecheck` após cada correção
