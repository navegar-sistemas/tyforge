# TyForge

[English](README.md)

[![npm version](https://img.shields.io/npm/v/tyforge)](https://www.npmjs.com/package/tyforge)
[![license](https://img.shields.io/npm/l/tyforge)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-blue)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D24-green)](https://nodejs.org/)

Validação de schemas type-safe, Result pattern e building blocks DDD para TypeScript.

**Zero boilerplate** — instale, importe, use. Cada validação, cada convenção de nomenclatura, cada padrão arquitetural já existe no TyForge. Você escreve lógica de domínio, não infraestrutura.

## Por que TyForge?

### Para humanos: código padronizado, zero debate

TyForge elimina um dos maiores custos ocultos em times de software: decidir como fazer as coisas.

Todo projeto que adota TyForge fala a mesma língua — mesmos prefixos, mesmas convenções, mesmo fluxo de validação e tratamento de erros. Um desenvolvedor familiarizado com TyForge consegue abrir qualquer projeto baseado nele e entender rapidamente toda a estrutura.

Isso vai além de estética. Quando validação, nomenclatura, regras de domínio e tratamento de erros já estão embutidos no framework, desenvolvedores deixam de escrever código repetitivo e passam a focar exclusivamente na lógica de negócio.

O ganho é cumulativo:

- Onboarding mais rápido
- Code reviews mais objetivos
- Menos inconsistências
- Refatorações mais seguras

Porque todos os projetos seguem exatamente o mesmo modelo mental.

### Para IA: menos ambiguidade, melhores resultados

Assistentes de código com IA funcionam melhor quando o ambiente é previsível. TyForge fornece exatamente isso: um conjunto fechado de padrões, regras e estruturas que eliminam ambiguidade.

Em vez de inferir convenções, a IA segue um sistema já definido — e validado pelo próprio código.

Na prática, isso resulta em:

- **Alta taxa de acerto na primeira tentativa** — o código gerado tende a compilar e passar nas validações sem ajustes, graças às restrições do sistema de tipos e do linter
- **Saída consistente** — independente do modelo ou da sessão, a estrutura gerada para Entities, UseCases e TypeFields segue o mesmo padrão
- **Autocorreção automática** — erros são rapidamente identificados por `tsc` e `tyforge-guard`, reduzindo iteração manual
- **Composição segura** — a IA consegue construir modelos complexos combinando TypeFields, schemas e eventos de domínio sem depender de contexto global

O resultado: menos tentativa e erro, mais código utilizável desde a primeira geração.

TyForge fornece a estrutura. A IA fornece a velocidade.

### Full-stack: uma única fonte de verdade

TyForge roda em qualquer lugar que tenha TypeScript — Node.js, Deno, Bun, Angular, React, Vue, Next.js, React Native, Electron. Os mesmos TypeFields que validam input na sua API validam formulários na sua UI.

Isso significa que:

- Validações não precisam ser reescritas
- Formatação não diverge entre cliente e servidor
- Regras de negócio não ficam espalhadas

Uma única definição de schema se torna a fonte de verdade para toda a stack.

TyForge centraliza as regras. Ambos os lados apenas consomem.

## Instalação

```bash
npm install tyforge
```

## Quick Start

### Validação de schema com inferência automática de tipos

```typescript
import { SchemaBuilder, FString, FEmail, FInt, isSuccess } from "tyforge";
import type { ISchema, InferProps, InferJson } from "tyforge";

const userSchema = {
  name:  { type: FString },
  email: { type: FEmail },
  age:   { type: FInt, required: false },
} satisfies ISchema;

// Tipos inferidos automaticamente — zero anotação manual
type TUserJson = InferJson<typeof userSchema>;
// => { name: string; email: string; age?: number }

type TUserProps = InferProps<typeof userSchema>;
// => { name: FString; email: FEmail; age?: FInt }

const validator = SchemaBuilder.compile(userSchema);
const result = validator.create({ name: "Maria Silva", email: "maria@navegar.com" });

if (isSuccess(result)) {
  result.value.name.getValue();  // "Maria Silva"
  result.value.email.getValue(); // "maria@navegar.com"
}
```

### Result pattern — error handling funcional

```typescript
import { ok, err, map, flatMap, fold } from "tyforge";
import type { Result } from "tyforge";

function divide(a: number, b: number): Result<number, Error> {
  if (b === 0) return err(new Error("Division by zero"));
  return ok(a / b);
}

const scaled = map(divide(10, 2), v => v * 100);     // ok(500)
const divided = flatMap(scaled, v => divide(v, 5));  // ok(100)
const message = fold(
  divided,
  value => `Resultado: ${value}`,
  error => `Erro: ${error.message}`,
);
// "Resultado: 100"
```

### TypeFields — Value Objects validados

```typescript
import { FEmail, FDocumentCpf, FCurrency, FPassword, TypeField } from "tyforge";

// Todo TypeField valida na criação
const email = FEmail.createOrThrow("user@company.com");
email.getValue();  // "user@company.com"
email.formatted(); // "user@company.com"

// CPF com validação de dígitos verificadores (mod 11)
const cpf = FDocumentCpf.createOrThrow("52998224725");
cpf.formatted(); // "529.982.247-25" (máscara progressiva)

// Senha com regras de complexidade (maiúscula, minúscula, dígito, especial, 8+ chars)
const pwd = FPassword.createOrThrow("S3cur3!Pass");

// Moeda com formatação locale-aware
TypeField.configure({ localeDisplay: "br" });
const price = FCurrency.createOrThrow(1234.50);
price.getValue();       // 123450 (armazenado como centavos inteiros)
price.toDecimalValue(); // 1234.5
price.formatted();      // "1.234,50" (formato brasileiro)
```

### Aritmética monetária — zero problemas de ponto flutuante

```typescript
import { FMoney, FCurrency, isSuccess } from "tyforge";

const a = FCurrency.createOrThrow(0.1);
const b = FCurrency.createOrThrow(0.2);
const sum = a.add(b); // Result<FMoney, ExceptionValidation>
if (isSuccess(sum)) sum.value.toDecimal(); // 0.3
// 0.1 + 0.2 = 0.30 (não 0.30000000000000004)
// Internamente: 10 + 20 = 30 centavos

const price = FMoney.createOrThrow(1050);  // 1050 centavos
price.toDecimal();    // 10.5
price.isPositive();   // true
price.isZero();       // false

const discount = FMoney.createOrThrow(200);
const final = price.subtract(discount); // ok(850 centavos)
```

### Domain Models — Entity, Aggregate, Domain Events

```typescript
import { SchemaBuilder, FId, FString, FEmail, ok, isFailure } from "tyforge";
import { Aggregate, DomainEvent } from "tyforge";
import type { ISchema, InferProps, InferJson } from "tyforge";

const userSchema = {
  id:    { type: FId, required: false },
  name:  { type: FString },
  email: { type: FEmail },
} satisfies ISchema;

type TUserProps = InferProps<typeof userSchema>;
type TUserJson = InferJson<typeof userSchema>;

class EventUserCreated extends DomainEvent<{ userId: string; email: string }> {
  protected readonly _classInfo = { name: "EventUserCreated", version: "1.0.0", description: "Evento de usuário criado" };
  readonly queueName = FString.createOrThrow("user-events");
  static create(userId: string, email: string): EventUserCreated {
    return new EventUserCreated("user.created", { userId, email });
  }
}

class User extends Aggregate<TUserProps, TUserJson> implements TUserProps {
  readonly id: FId | undefined;
  readonly name: FString;
  readonly email: FEmail;

  protected readonly _classInfo = { name: "User", version: "1.0.0", description: "User aggregate" };

  private constructor(props: TUserProps) {
    super();
    this.id = props.id;
    this.name = props.name;
    this.email = props.email;
  }

  static create(data: TUserJson) {
    const validator = SchemaBuilder.compile(userSchema);
    const result = validator.create(data);
    if (isFailure(result)) return result;

    const user = new User(result.value);
    const id = user.id?.getValue() ?? FId.generateId();
    user.addDomainEvent(EventUserCreated.create(id, user.email.getValue()));
    return ok(user);
  }
}
```

### Expose / Redaction — controle de saída JSON

```typescript
const schema = {
  name:     { type: FString },
  email:    { type: FEmail, expose: "private" },
  password: { type: FPassword, expose: "redacted" },
} satisfies ISchema;

// toJSON(), JSON.stringify() ou serialize("public") — oculta private + redacted
// => { name: "Maria", email: "[REDACTED]", password: "[REDACTED]" }

// serialize("private") — mostra private, oculta redacted
// => { name: "Maria", email: "maria@email.com", password: "[REDACTED]" }

// serialize("redacted") — mostra tudo
// => { name: "Maria", email: "maria@email.com", password: "S3cur3!Pass" }
```

### Sistema de locale — display + region + data, configurados independentemente

```typescript
import { TypeField, FBankCode, FCurrency } from "tyforge";

// Configurar três eixos separadamente: exibição, regras de região e formatação de dados
TypeField.configure({ localeDisplay: "br", localeRegion: "br", localeData: "br" });

// localeRegion: "br" → exige formato ISPB de 8 dígitos
FBankCode.createOrThrow("60701190"); // OK (ISPB do Itaú)

// localeDisplay: "br" → formata com separadores brasileiros
FCurrency.createOrThrow(1234.50).formatted(); // "1.234,50"

// localeData: "br" → formatted("data") para formatação de API/persistência
FCurrency.createOrThrow(1234.50).formatted("data"); // "1.234,50"

// Tipos estritos (TLocaleDisplay, TLocaleRegion, TLocaleData) com exhaustive switch:
// adicionar um novo locale causa erros de compilação onde o tratamento está faltando
```

### Normalização de input de formulário

```typescript
import { FCurrency, FInt } from "tyforge";

// formCreate/formAssign normalizam inputs string de formulários HTML
FCurrency.formCreate("1234,50");  // "1234,50" → 1234.50 → 123450 centavos
FInt.formCreate("42");            // "42" → 42
FInt.formCreate("0x1A");          // rejeitado (hex não permitido)
FInt.formCreate("1e5");           // rejeitado (notação científica não permitida)
```

### Validação em lote com workers paralelos

```typescript
import { SchemaBuilder, FString, FEmail } from "tyforge";
import type { ISchema } from "tyforge";

const schema = {
  name:  { type: FString },
  email: { type: FEmail },
} satisfies ISchema;

const validator = SchemaBuilder.compile(schema);

const items = Array.from({ length: 10000 }, (_, i) => ({
  name: `User ${i}`,
  email: `user${i}@company.com`,
}));

// Sequencial
const sequential = await validator.batchCreate(items);

// Paralelo com 4 worker threads
const parallel = await validator.batchCreate(items, { concurrency: 4 });
// parallel.ok: itens validados
// parallel.errors: itens que falharam com índice + detalhe do erro
```

### Exceptions — RFC 7807

```typescript
import { ExceptionValidation } from "tyforge";

const err = ExceptionValidation.create("email", "Invalid email format");
err.status; // 400
err.toJSON();
// {
//   type: "ExceptionValidation",
//   title: "Erro de Validação",
//   detail: "Invalid email format",
//   status: 400,
//   instance: "",
//   uri: "",
//   field: "email",
//   code: "VALIDATION_ERROR",
//   additionalFields: undefined,
//   retriable: true
// }
```

### Schemas aninhados e arrays

```typescript
const orderSchema = {
  id:      { type: FId },
  address: {
    street: { type: FString },
    city:   { type: FString },
    state:  { type: FStateCode },
  },
  items: [{
    type: {
      productId: { type: FId },
      quantity:  { type: FInt },
      price:    { type: FMoney },
    },
  }],
} satisfies ISchema;

// Validação profundamente aninhada com paths indexados:
// "items[2].price" → "Value must have at most 0 decimal places."
```

### Linter — impõe convenções automaticamente

```bash
npm install --save-dev @tyforge/guard

npx tyforge-guard             # verifica todos os .ts
npx tyforge-guard --staged    # verifica apenas arquivos staged
npx tyforge-guard --fix       # auto-corrige o que for possível
npx tyforge-guard --init      # configura pre-commit hooks (Husky/Lefthook/nativo)
```

Regras: `no-any`, `no-cast`, `no-non-null`, `no-ts-ignore`, `no-export-default`, `no-to-json-lowercase`, `no-new-type-field`, `no-magic-http-status`, `no-declare`, `no-satisfies-without-prefix`, `no-console`, `no-throw-in-domain`, `no-direct-domain-instantiation`, `no-numeric-separator`, `no-prettier-ignore`, `max-line-length`, `no-public-constructor-domain`, `no-invalid-factory-signature`.

## Módulos

| Módulo | Descrição |
|--------|-----------|
| **Result Pattern** | `ok()`, `err()`, `map`, `flatMap`, `fold`, `match`, `getOrElse`, `orElse`, `all`, `allSettled`, `toPromise` — error handling funcional com zero exceções |
| **Schema Builder** | Validação compilada de schemas com inferência `InferProps`/`InferJson`, objetos aninhados, arrays, `batchCreate`, `composeSchema` |
| **Type Fields** | Value Objects validadores — strings, emails, moeda, bancário, documentos, PIX, segurança, enums, datas, identificadores |
| **Domain Models** | Entity, ValueObject, Aggregate (com domain events), Dto (também base dos prefixos DtoIn e DtoOut), DtoReq, DtoRes — building blocks DDD completos |
| **Exceptions** | Tipos RFC 7807 com factory methods e constantes `OHttpStatus` |
| **Application** | UseCase, IMapper, Saga, DomainEventDispatcher, interfaces CQRS |
| **Infrastructure** | Repository, RepositoryRead, RepositoryWrite, RepositoryCrud, Paginated, ServiceBase, IUnitOfWork, IOutbox |
| **HTTP Client** | `@tyforge/http` — classe base abstrata `ServiceHttp` — cliente HTTP seguro com Result pattern, proteção contra SSRF/CRLF/path traversal, timeout, `ExceptionHttp` |
| **GraphQL Client** | `@tyforge/graphql` — classe base abstrata `ServiceGraphQL` — cliente GraphQL seguro com Result pattern, bloqueio de introspection, proteção contra prototype pollution, detecção de UNAUTHENTICATED, `ExceptionGraphQL` |
| **WebSocket Client** | `@tyforge/websocket` — classe base abstrata `ServiceWebSocket` — cliente WebSocket com connect/disconnect/send/subscribe/unsubscribe, reconnect com jitter e delay cap, proteção contra SSRF, `ExceptionWebSocket` |
| **Tools** | TypeGuard, ToolObjectTransform (flatten/unflatten), ToolParse, ToolFormattingDateISO8601, ToolHeaderSecurity, ToolCliParser (`tyforge/tools`), ToolNetworkSecurity (`tyforge/tools/network-security`) |
| **Linter** | `@tyforge/guard`, `npx tyforge-guard` — regras de convenção e arquitetura com `--init` / `--fix` / `--format json` para CI |
| **Config** | `tyforge.config.json` — níveis de validação (`full`, `type`, `none`), pinagem de dependências, branch de release e configurações do linter. Os TypeFields não leem o arquivo: use `TypeField.configure()` |

### Type Fields por Categoria

| Categoria | Campos |
|-----------|--------|
| **Strings** | FString, FText, FDescription, FMapKey, FFullName, FBusinessName, FEmail, FPhoneNumber |
| **Numéricos** | FInt, FFloat |
| **Paginação** | FPageNumber, FPageSize, FSortOrder |
| **Moeda** | FMoney (centavos inteiros), FCurrency (conveniência decimal) — aritmética, comparações, `fromDecimal()` |
| **Datas** | FDate, FDateISODate, FDateTimeISOZ, FDateTimeISOZMillis, FDateISOCompact, FDateTimeISOCompact, FDateTimeISOFullCompact |
| **Identificadores** | FId, FIdReq, FIdSeq, FIdentifier, FTransactionId, FDeviceId, FCorrelationId, FReconciliationId, FIdempotencyKey, FCertificateThumbprint |
| **Documentos** | FDocumentCpf, FDocumentCnpj, FDocumentCpfOrCnpj, FDocumentRg, FDocumentId, FDocumentType, FDocumentStateRegistration, FDocumentMunicipalRegistration |
| **Bancário** | FBankCode, FBankBranch, FBankAccountNumber, FBankAccountType, FBankNsu, FBankE2eId, FBoletoBarcode, FEmvQrCodePayload |
| **PIX** | FPixKey, FPixKeyType |
| **Segurança** | FApiKey, FBearer, FPassword, FTransactionPassword, FSignature, FPublicKeyPem, FTotpCode, FTotpSecret, FHashAlgorithm |
| **HTTP** | FHttpMethod, FHttpFormat, FHttpStatus |
| **GraphQL** | FGraphQLDocument, FGraphQLOperationName, FFetchPolicy |
| **URL** | FUrlOrigin, FUrlFull, FUrlPath, FUrlDns, FUrlQuery |
| **Nomes de código** | FCodeNamePascalCase, FCodeNameCamelCase, FCodeNameUpperSnakeCase |
| **Enums** | FAppStatus, FBoolInt, FPersonType, FGender, FMaritalStatus, FTransactionStatus, FStateCode |
| **Outros** | FBoolean, FJson, FTraceId, FZipCode |

### Subpath Exports

```typescript
import { ok, err } from "tyforge/result";
import { FString, FEmail } from "tyforge/type-fields";
import { ExceptionValidation } from "tyforge/exceptions";
import { SchemaBuilder } from "tyforge/schema";
import { TypeGuard } from "tyforge/tools";
import { ToolNetworkSecurity } from "tyforge/tools/network-security"; // Node.js
import { loadTyForgeConfig } from "tyforge/config"; // Node.js
import { ServiceBase } from "tyforge/infrastructure/service-base";
```

Os clientes HTTP, GraphQL e WebSocket são pacotes separados:

```typescript
import { ServiceHttp, ExceptionHttp } from "@tyforge/http";
import { ServiceGraphQL, ExceptionGraphQL } from "@tyforge/graphql";
import { ServiceWebSocket, ExceptionWebSocket } from "@tyforge/websocket";
```

## Documentação

Documentação completa em [tyforge.navegarsistemas.com.br](https://tyforge.navegarsistemas.com.br).

## Licença

MIT - [Navegar Sistemas](https://navegarsistemas.com.br/)
