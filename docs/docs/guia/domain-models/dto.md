---
title: Dto
sidebar_position: 5
---

# Dto

Um **Dto** (Data Transfer Object) é um Value Object especializado para transporte de dados. Há três classes base:

| Classe | Uso | Campos |
|--------|-----|--------|
| `Dto` | Transporte de dados fora de um request HTTP: entrada (`DtoIn`) e saída (`DtoOut`) | Livres |
| `DtoReq` | Request HTTP | `body?`, `headers?`, `query?`, `params?` |
| `DtoRes` | Response HTTP | `status`, `body?`, `headers?`, `query?`, `params?` |

## Qual usar

O prefixo do nome diz o sentido dos dados:

| Prefixo | Uso | Classe base | Exemplo |
|---------|-----|-------------|---------|
| `DtoReq` | Entrada de um request HTTP | `DtoReq` | `DtoReqCreateUser` |
| `DtoRes` | Saída de uma response HTTP | `DtoRes` | `DtoResUserProfile` |
| `DtoIn` | Entrada fora de HTTP: fila, job, linha de comando, chamada entre módulos | `Dto` | `DtoInPdfConvert` |
| `DtoOut` | Saída fora de HTTP | `Dto` | `DtoOutPdfConvert` |
| `Dto` | Dados que não são só de entrada nem só de saída | `Dto` | `DtoAddress` |

`DtoIn` e `DtoOut` são prefixos de nome, não classes do TyForge: os dois estendem `Dto`. O arquivo segue o nome da classe, como `dto-in-pdf-convert.ts`.

## Assinatura

```typescript
abstract class Dto<TProps, TPropsJson> extends ValueObject<TProps, TPropsJson> {
  protected constructor();
}

abstract class DtoReq<
  TProps extends TDtoReqProps,
  TPropsJson extends TDtoReqPropsJson,
> extends ValueObject<TProps, TPropsJson> {
  protected constructor();
}

abstract class DtoRes<
  TProps extends TDtoResProps,
  TPropsJson extends TDtoResPropsJson,
> extends ValueObject<TProps, TPropsJson> {
  protected constructor();
}
```

## Interfaces base

### `TDtoReqProps` e `TDtoResProps`

Definem a estrutura das propriedades internas, usando TypeFields:

```typescript
export interface TDtoReqProps {
  body?: unknown;
  headers?: Record<string, TypeField<unknown>>;
  query?: Record<string, TypeField<unknown>>;
  params?: Record<string, TypeField<unknown>>;
}

export interface TDtoResProps {
  status: FHttpStatus;
  body?: unknown;
  headers?: Record<string, TypeField<unknown>>;
  query?: Record<string, TypeField<unknown>>;
  params?: Record<string, TypeField<unknown>>;
}
```

### `TDtoReqPropsJson` e `TDtoResPropsJson`

Definem a estrutura da representação JSON (primitivos):

```typescript
export interface TDtoReqPropsJson {
  body?: unknown;
  headers?: Record<string, unknown>;
  query?: Record<string, unknown>;
  params?: Record<string, unknown>;
}

export interface TDtoResPropsJson {
  status: THttpStatus;
  body?: unknown;
  headers?: Record<string, unknown>;
  query?: Record<string, unknown>;
  params?: Record<string, unknown>;
}
```

## Campos predefinidos

| Campo | Tipo (Props) | Tipo (JSON) | Descrição |
|-------|-------------|-------------|-----------|
| `status` (só `DtoRes`) | `FHttpStatus` | `THttpStatus` (number) | Código HTTP da resposta |
| `body?` | `unknown` | `unknown` | Corpo da requisição/resposta |
| `headers?` | `Record<string, TypeField>` | `Record<string, unknown>` | Headers HTTP tipados |
| `query?` | `Record<string, TypeField>` | `Record<string, unknown>` | Query parameters tipados |
| `params?` | `Record<string, TypeField>` | `Record<string, unknown>` | Path parameters tipados |

O `status` é obrigatório no `DtoRes` e não existe no `DtoReq`; os demais campos são opcionais. `Dto` não impõe nenhum campo.

## Exemplo

O Dto recebe os dados brutos do request, valida com o `SchemaBuilder` e retorna um `Result`. Se a validação falhar, o Dto não é criado:

```typescript
import {
  DtoReq, FEmail, FId, FString, SchemaBuilder, isFailure, isSuccess, ok,
} from "tyforge";
import type {
  Exceptions, ISchema, InferJson, InferProps, Result,
} from "tyforge";

// 1. Defina o schema e infira os tipos
const criarUsuarioSchema = {
  body: {
    nome: { type: FString },
    email: { type: FEmail },
  },
  params: {
    tenantId: { type: FId },
  },
} satisfies ISchema;

type TDtoReqCriarUsuarioProps = InferProps<typeof criarUsuarioSchema>;
type TDtoReqCriarUsuarioJson = InferJson<typeof criarUsuarioSchema>;

const criarUsuarioValidator = SchemaBuilder.compile(criarUsuarioSchema);

// 2. Implemente o Dto
class DtoReqCriarUsuario extends DtoReq<TDtoReqCriarUsuarioProps, TDtoReqCriarUsuarioJson> {
  protected readonly _classInfo = {
    name: "DtoReqCriarUsuario",
    version: "1.0.0",
    description: "DTO para criação de usuário",
  };

  readonly body: TDtoReqCriarUsuarioProps["body"];
  readonly params: TDtoReqCriarUsuarioProps["params"];

  private constructor(props: TDtoReqCriarUsuarioProps) {
    super();
    this.body = props.body;
    this.params = props.params;
  }

  static create<T = TDtoReqCriarUsuarioJson>(data: T): Result<DtoReqCriarUsuario, Exceptions> {
    const result = criarUsuarioValidator.create(data);
    if (isFailure(result)) return result;
    return ok(new DtoReqCriarUsuario(result.value));
  }
}

// 3. Use o Dto
const dto = DtoReqCriarUsuario.create({
  body: { nome: "Maria Silva", email: "maria@email.com" },
  params: { tenantId: FId.generateId() },
});

if (isSuccess(dto)) {
  // Serializar — TypeFields são desembrulhados automaticamente
  const json = dto.value.toJSON();
  // {
  //   body: { nome: "Maria Silva", email: "maria@email.com" },
  //   params: { tenantId: "uuid-aqui" }
  // }
}

const invalido = DtoReqCriarUsuario.create({
  body: { nome: "Maria Silva", email: "inválido" },
  params: { tenantId: FId.generateId() },
});

if (isFailure(invalido)) {
  console.log(invalido.error.field); // "body.email"
}
```

## Entrada e saída fora de HTTP

Um caso de uso que converte HTML em PDF não depende de HTTP, então recebe um `DtoIn` e devolve um `DtoOut`, sem `body` nem `status`:

```typescript
import {
  Dto, FInt, FString, FText, SchemaBuilder, UseCase, isFailure, ok,
} from "tyforge";
import type {
  Exceptions, ISchema, InferJson, InferProps, Result, ResultPromise,
} from "tyforge";

const pdfConvertInSchema = {
  fileName: { type: FString },
  html: { type: FText },
} satisfies ISchema;

type TDtoInPdfConvertProps = InferProps<typeof pdfConvertInSchema>;
type TDtoInPdfConvertJson = InferJson<typeof pdfConvertInSchema>;

const pdfConvertInValidator = SchemaBuilder.compile(pdfConvertInSchema);

class DtoInPdfConvert
  extends Dto<TDtoInPdfConvertProps, TDtoInPdfConvertJson>
  implements TDtoInPdfConvertProps
{
  protected readonly _classInfo = {
    name: "DtoInPdfConvert",
    version: "1.0.0",
    description: "Entrada da conversão de HTML em PDF",
  };

  readonly fileName: FString;
  readonly html: FText;

  private constructor(props: TDtoInPdfConvertProps) {
    super();
    this.fileName = props.fileName;
    this.html = props.html;
  }

  static create<T = TDtoInPdfConvertJson>(
    data: T,
  ): Result<DtoInPdfConvert, Exceptions> {
    const result = pdfConvertInValidator.create(data);
    if (isFailure(result)) return result;
    return ok(new DtoInPdfConvert(result.value));
  }
}

const pdfConvertOutSchema = {
  path: { type: FString },
  pages: { type: FInt },
} satisfies ISchema;

type TDtoOutPdfConvertProps = InferProps<typeof pdfConvertOutSchema>;
type TDtoOutPdfConvertJson = InferJson<typeof pdfConvertOutSchema>;

const pdfConvertOutValidator = SchemaBuilder.compile(pdfConvertOutSchema);

class DtoOutPdfConvert
  extends Dto<TDtoOutPdfConvertProps, TDtoOutPdfConvertJson>
  implements TDtoOutPdfConvertProps
{
  protected readonly _classInfo = {
    name: "DtoOutPdfConvert",
    version: "1.0.0",
    description: "Resultado da conversão de HTML em PDF",
  };

  readonly path: FString;
  readonly pages: FInt;

  private constructor(props: TDtoOutPdfConvertProps) {
    super();
    this.path = props.path;
    this.pages = props.pages;
  }

  static create<T = TDtoOutPdfConvertJson>(
    data: T,
  ): Result<DtoOutPdfConvert, Exceptions> {
    const result = pdfConvertOutValidator.create(data);
    if (isFailure(result)) return result;
    return ok(new DtoOutPdfConvert(result.value));
  }
}

class PdfConvert extends UseCase<
  DtoInPdfConvert,
  Result<DtoOutPdfConvert, Exceptions>
> {
  protected readonly _classInfo = {
    name: "PdfConvert",
    version: "1.0.0",
    description: "Converte HTML em PDF",
  };

  async execute(
    input: DtoInPdfConvert,
  ): ResultPromise<DtoOutPdfConvert, Exceptions> {
    // A conversão em si fica em um serviço de infraestrutura
    return DtoOutPdfConvert.create({
      path: `output/${input.fileName.getValue()}`,
      pages: 1,
    });
  }
}
```

## Comparação

Por herdar de `ValueObject`, o Dto utiliza comparação estrutural de todos os campos, inclusive `private` e `redacted`:

```typescript
dto1.equals(dto2); // true se todos os campos forem idênticos
```
