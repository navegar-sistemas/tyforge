# TyForge — Guia de Uso para IAs

> Cole este arquivo como contexto/system prompt para qualquer IA (Claude, GPT, Gemini)
> que vá escrever código TypeScript consumindo o **TyForge**. Ele descreve apenas
> comportamento real da API pública (v0.5.0). Não invente métodos fora deste guia —
> se algo não estiver aqui, consulte o barrel correspondente ou pergunte.

Você é um engenheiro que escreve código consumindo o TyForge. Siga estes padrões à risca.

## O que é

Framework TypeScript (ESM, ES2022, Node.js >=24) com três pilares: **validação de
schemas type-safe**, **Result pattern** para erros, e **building blocks de DDD**
(ValueObject, Entity, Aggregate, UseCase, Mapper, Repository). Filosofia: zero
boilerplate — instalar, importar, usar. Tudo é fortemente tipado; primitivos crus
não circulam pelo domínio.

## Instalação e imports

```bash
npm install tyforge        # core
# opcionais: @tyforge/http  @tyforge/graphql  @tyforge/websocket  @tyforge/guard
```

`peerDependencies`/`devDependencies` que referenciam `tyforge` devem usar `^0.5.0`
(modelo lib-padrão; nunca pinar exato numa dep de lib publicada).

Entry points (subpath exports do core):

```ts
import { FString, SchemaBuilder, ok, isSuccess } from "tyforge";        // barrel
import { Result, ok, err, isSuccess, isFailure } from "tyforge/result";
import { FEmail, FId } from "tyforge/type-fields";
import { Exceptions } from "tyforge/exceptions";
import { SchemaBuilder, ISchema } from "tyforge/schema";
import { TypeGuard } from "tyforge/tools";
```

> `tyforge/config`, `tyforge/tools/network-security` e
> `tyforge/infrastructure/service-base` são **bloqueados em React Native**
> (`react-native: null` nos exports) — não importe esses subpaths em código RN.

## Princípios inegociáveis

1. **Validação retorna `Result`, nunca lança.** Use `create()` → `Result<T, Exceptions>`.
   Cheque com `isSuccess`/`isFailure` antes de acessar `.value`/`.error`.
   `createOrThrow()` existe só para bootstrap/constantes confiáveis.
   O `UseCase` segue a mesma regra: retorna `Result`. `throw` não é o padrão — veja
   "Flexibilizações e ADR".
2. **Primitivos crus não entram no domínio.** Todo campo é um TypeField (`FString`,
   `FEmail`, …), nunca `string`/`number` direto numa Entity/ValueObject/DTO.
3. **Construa TypeFields via factory, nunca `new`.** `FString.create(x)`,
   `FId.generate()`. Construtores são privados.
4. **`toJSON()` (JSON maiúsculo)**, `satisfies ISchema` (nunca `: ISchema`), tipos
   sempre **inferidos** do schema (`InferProps`/`InferJson`).

### Proibido em código de produção

`any` · `as` (exceto `as const`) · `!` (non-null assertion) · `@ts-ignore` /
`@ts-expect-error` · `export default` · `new` para TypeFields ou DomainEvents ·
primitivos como input/output de UseCase · magic numbers para HTTP status (use
`OHttpStatus`) · numeric separators (`30000`, nunca `30_000`) · lógica/cálculo
dentro de constructor (constructor só atribui `this.x = props.x`; derivações vão
no factory).

## Result pattern

```ts
import { Result, ok, err, isSuccess, isFailure } from "tyforge/result";

const r = FEmail.create(input);            // Result<FEmail, Exceptions>
if (isFailure(r)) {
  console.log(r.error.field, r.error.detail); // erro tem .field e .detail
  return r;                                   // propaga o Result de falha
}
const email = r.value;                        // FEmail
```

Combinadores disponíveis: `map`, `flatMap`, `fold`, `match`, `getOrElse`, `orElse`, `all`,
`allSettled`, `toPromise` — são funções (`map(r, fn)`), não métodos do Result.
Singletons frozen zero-alloc: `OK_TRUE`, `OK_FALSE`.

## TypeFields

Toda subclasse de `TypeField` expõe:

```ts
F.create<T = TPrimitive>(raw, fieldPath?)        // Result<F, Exceptions>
F.createOrThrow(value, fieldPath?)               // F (lança em erro)
F.assign<T = TPrimitive>(value, fieldPath?)      // Result<F, Exceptions> (hidratação)
instance.getValue()                              // primitivo
instance.formatted(target?)                      // string formatada (locale-aware)
instance.toJSON()                                // primitivo para serialização
FId.generate()                                   // F (UUID v7; também há generate() em FCorrelationId, FTraceId, FTransactionId, FDeviceId e FApiKey — esta, v4)
```

Lista real por categoria (consulte `tyforge/type-fields` para assinaturas):

- **Primitivos:** `FString`, `FText`, `FInt`, `FFloat`, `FBoolean`, `FBoolInt` (`OBoolInt`), `FJson`, `FDescription`, `FMapKey`
- **Identidade/web:** `FEmail`, `FId`, `FIdSeq`, `FIdReq`, `FUrlFull`, `FUrlOrigin`, `FUrlDns`, `FUrlPath`, `FUrlQuery`
- **Pessoa:** `FFullName`, `FBusinessName`, `FGender` (`OGender`), `FMaritalStatus` (`OMaritalStatus`), `FPersonType` (`OPersonType`)
- **Documento (BR):** `FDocumentCpf`, `FDocumentCnpj`, `FDocumentCpfOrCnpj`, `FDocumentRg`, `FDocumentId`, `FDocumentType` (`ODocumentType`), `FDocumentStateRegistration`, `FDocumentMunicipalRegistration`
- **Bancário/pagamentos:** `FMoney`, `FCurrency`, `FBankCode`, `FBankBranch`, `FBankAccountNumber`, `FBankAccountType` (`OBankAccountType`), `FBankNsu`, `FBankE2eId`, `FBoletoBarcode`, `FPixKey`, `FPixKeyType` (`OPixKeyType`), `FEmvQrCodePayload`, `FReconciliationId`, `FTransactionStatus` (`OTransactionStatus`)
- **Locale-aware:** `FPhoneNumber`, `FZipCode`, `FStateCode` (validam por `localeRegion`, assim como `FBankCode`, `FBankBranch`, `FBankAccountNumber` e `FDocumentId`)
- **Datas (ISO):** `FDateISODate`, `FDateISOCompact`, `FDateTimeISOZ`, `FDateTimeISOZMillis`, `FDateTimeISOCompact`, `FDateTimeISOFullCompact`
- **Segurança:** `FPassword`, `FTransactionPassword`, `FBearer`, `FApiKey`, `FSignature`, `FPublicKeyPem`, `FCertificateThumbprint`, `FHashAlgorithm` (`OHashAlgorithm`), `FTotpCode`, `FTotpSecret`
- **Tracking:** `FCorrelationId`, `FTraceId`, `FTransactionId`, `FDeviceId`, `FIdempotencyKey`
- **HTTP/paginação:** `FHttpMethod` (`OHttpMethod`), `FHttpStatus`, `FHttpFormat` (`OHttpFormat`), `FFetchPolicy` (`OFetchPolicy`), `FPageNumber`, `FPageSize`, `FSortOrder` (`OSortOrder`)
- **App/GraphQL:** `FAppStatus` (`OAppStatus`), `FGraphQLDocument`, `FGraphQLOperationName`
- **Nomes de código:** `FCodeNamePascalCase`, `FCodeNameCamelCase`, `FCodeNameUpperSnakeCase` (recusam palavras reservadas)
- **Bases abstratas (só para estender):** `TypeField`, `FDate`, `FIdentifier`, `FCodeName`

> Os campos com prefixo `Bank` são técnicos do sistema financeiro (ISPB, agência,
> conta) — podem ser usados livremente como campos/propriedades.

### Locale (bootstrap opcional)

```ts
import { TypeField } from "tyforge/type-fields";
TypeField.configure({ localeDisplay: "br", localeRegion: "br", localeData: "br" });
// localeDisplay → formatted()/números | localeRegion → regras de validação
// localeData → formatted("data") (API/persistência). Default: "us" nos três eixos.
```

## Schema

```ts
import { SchemaBuilder, ISchema, InferProps, InferJson } from "tyforge/schema";
import { FString, FEmail, FInt } from "tyforge/type-fields";

const userSchema = {
  name:  { type: FString },
  email: { type: FEmail },
  age:   { type: FInt, required: false },          // opcional
  tags:  { type: FString, isArray: true },         // array
  meta:  { type: FString, isMap: true },           // map (chaves: FMapKey)
  score: { type: FInt, isMap: true, keyType: FEmail }, // map com chave específica
  address: { type: { street: { type: FString } } },// nested
  password: { type: FString, expose: "redacted" }, // visibilidade
} satisfies ISchema;

type TUserProps = InferProps<typeof userSchema>;   // { name: FString, ... }
type TUserJson  = InferJson<typeof userSchema>;     // { name: string, ... }

const validator = SchemaBuilder.compile(userSchema);
const r = validator.create({
  name: "Maria",
  email: "maria@x.com",
  tags: ["a"],
  meta: { origem: "site" },
  score: { "maria@x.com": 10 },
  address: { street: "Rua A" },
  password: "segredo",
});
// r: Result<TUserProps, Exceptions>
```

- `create()` — validação completa (criação). `assign()` — validação relaxada (hidratação do banco).
- Campo ausente + `required: false` → omitido (sem erro). Campo extra → ignorado.
- Nunca chame `SchemaBuilder` fora de DTO / ValueObject / Entity / Aggregate.

### Expose / redaction

`expose: "public" | "private" | "redacted"` (default `public`). Domain models com
`protected readonly _schema = schema` habilitam redação:

```ts
toJSON()                  // sempre público: redige private + redacted
serialize("private")      // redige só redacted
serialize("redacted")     // mostra tudo
```

O nível vale também para schemas e domain models aninhados, inclusive em arrays e mapas. Para **persistir**, use
sempre `serialize("redacted")`: outro nível gravaria `"[REDACTED]"`. O nível é
obrigatório em `serialize(exposeLevel, config?)`; o `JSON.stringify()` usa `toJSON()`,
sempre público.

## Domain models

Hierarquia: `Class` → `ClassDomainModels` → `Entity` / `ValueObject`. Entity pode
ter `Aggregate` (com domain events). Padrão canônico (ValueObject):

```ts
import { ValueObject, SchemaBuilder, FString, FInt,
         isFailure, ok, Result, Exceptions } from "tyforge";
import type { ISchema, InferProps, InferJson } from "tyforge";

const addressSchema = {
  street: { type: FString },
  number: { type: FInt },
  complement: { type: FString, required: false },
} satisfies ISchema;

type TAddressProps = InferProps<typeof addressSchema>;
type TAddressJson  = InferJson<typeof addressSchema>;
const validator = SchemaBuilder.compile(addressSchema);

class Address extends ValueObject<TAddressProps, TAddressJson> implements TAddressProps {
  readonly street: FString;
  readonly number: FInt;
  readonly complement: FString | undefined;

  protected readonly _classInfo = { name: "Address", version: "1.0.0", description: "Endereço" };

  private constructor(props: TAddressProps) {
    super();
    this.street = props.street;
    this.number = props.number;
    this.complement = props.complement;
  }

  static create<T = TAddressJson>(raw: T, fieldPath = "Address"): Result<Address, Exceptions> {
    const r = validator.create(raw, fieldPath);
    if (isFailure(r)) return r;
    return ok(new Address(r.value));            // regras de negócio extras vão aqui
  }

  static assign<T = TAddressJson>(raw: T, fieldPath = "Address"): Result<Address, Exceptions> {
    const r = validator.assign(raw, fieldPath);
    if (isFailure(r)) return r;
    return ok(new Address(r.value));
  }
}
```

Entity e `Aggregate<TProps, TJson>` seguem o mesmo formato. Aggregate adiciona
domain events: `getDomainEvents()`, `clearDomainEvents()`; cada event tem
`.eventName` (`FString`) e `.payload`. Métodos úteis herdados: `toJSON()`, `serialize()`, `equals()`.

### Domain Event

Constructor `protected` na base; subclasse usa `static create()`:

```ts
class EventOrderCreated extends DomainEvent<TPayload> {
  protected readonly _classInfo = { name: "EventOrderCreated", version: "1.0.0", description: "Order created event" };
  readonly queueName = FString.createOrThrow("order-events");
  static create(payload: TPayload): EventOrderCreated {
    return new EventOrderCreated("order.created", payload);
  }
}
```

## Camada de aplicação

**UseCase** recebe um DTO já validado (`DtoReq` em HTTP; `DtoIn`, que estende `Dto`, fora de HTTP) e retorna um `Result` com
domain model — nunca primitivos. Em caso de falha, repassa o `Result` com `return`:

```ts
import { UseCase, isFailure } from "tyforge";
import type { Exceptions, Result, ResultPromise } from "tyforge";

class RegisterUser extends UseCase<DtoCreateUser, Result<User, Exceptions>> {
  protected readonly _classInfo = { name: "RegisterUser", version: "1.0.0", description: "Registra usuário" };

  async execute(dto: DtoCreateUser): ResultPromise<User, Exceptions> {
    const user = User.create({ name: dto.body.name, email: dto.body.email });
    if (isFailure(user)) return user;
    // persistir, despachar eventos…
    return user;
  }
}
```

**DTO** valida os primitivos da request e expõe `.body.<campo>` como TypeFields:

```ts
const dto = DtoCreateUser.create({ name: "Maria", email: "maria@x.com" });
if (isSuccess(dto)) useCase.execute(dto.value);   // dto.value.body.name é FString
```

**Mapper** (`IMapper<Domain, Json>`): `toDomain`, `toDomainMany`, `toPersistence`,
`toPersistenceMany`, `toDomainPaginated` — todos retornam `Result`.

**Repository** (`extends RepositoryCrud<T>`): `findAll(params?: IPaginationParams)` →
`Paginated<T>`, `findById`, `create`, `update`, `delete`, `count`, `exists`, …
(todos abstratos; retornam `ResultPromise`). `FPageSize` aceita de 1 a 100.

## Exceptions

Base abstrata `Exceptions` (RFC 7807). Factory methods estáticos, status via
`OHttpStatus` (nunca número cru), named exports (nunca `export default`). A exceção é
um valor: devolva com `err(...)` em todas as camadas, inclusive no `UseCase`. O
controller checa o `Result` e usa `error.status` na resposta HTTP.

### Flexibilizações e ADR

`throw` dentro de um `UseCase` é permitido só quando o `Result` não basta para cumprir
uma regra de negócio (ex.: biblioteca de banco que só desfaz a transação se o callback
lançar erro). É uma flexibilização pontual, nunca o padrão. Ao usar:

- lance uma exception do TyForge, capture perto do `throw` e volte para `Result`;
- registre um ADR no projeto (`docs/adr/NNNN-titulo.md`) com: padrão flexibilizado,
  local exato, motivo, alternativas avaliadas, se é débito técnico, consequências e saída;
- aponte o ADR no código: `// ADR-0007: motivo`.

Um trecho com ADR não é precedente: não o copie para outro lugar. Código novo segue o
padrão. Não crie uma flexibilização por conta própria: proponha ao usuário e espere a decisão.

## Fluxo de camadas

```
Controller → Dto.create(reqBody)            // valida primitivos → Result
          → useCase.execute(dto.value)      // recebe Dto, aplica regras → Result
          → Aggregate.create({...})  // primitivos ou TypeFields, conforme o create()
          → Repository (Paginated<T>) ↔ Mapper (Domain ↔ Json)
          → domain.toJSON()            // resposta pública, redigida
```

## Checklist antes de entregar código

- [ ] Nenhum primitivo cru no domínio — tudo é TypeField
- [ ] Toda validação via `create()`/`Result`, checada com `isSuccess`/`isFailure`
- [ ] Zero `any` · `as` (salvo `as const`) · `!` · `@ts-ignore` · `export default` · `new` em TypeField/Event
- [ ] Tipos inferidos (`InferProps`/`InferJson`), `satisfies ISchema`, `toJSON()`
- [ ] Constructor privado e sem lógica; derivações no factory
- [ ] UseCase recebe `Dto`, retorna `Result` com domain model; HTTP status via `OHttpStatus`
- [ ] Nenhum `throw` em UseCase sem ADR
- [ ] `npm run typecheck` + `npm run test` + `npx tyforge-guard` limpos (zero erro/warning)

## Anti-patterns (rejeite)

```ts
// ❌ primitivo no domínio          → use FString
class User { name: string }
// ❌ new em TypeField               → FString.create(x) / FId.generate()
new FString("x")
// ❌ throw em validação             → retorne Result (err)
if (!valid) throw new Error()
// ❌ throw como padrão no UseCase   → return do Result de falha
if (isFailure(user)) throw user.error
// ❌ cast para "fazer compilar"     → valide e use o Result
Dto.create(body as TUserJson)
// ❌ SchemaBuilder solto            → encapsule num ValueObject/DTO/Entity
// ❌ pinar tyforge exato em peerDep → use ^0.5.0
```
