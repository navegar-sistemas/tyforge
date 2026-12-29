---
title: Dto
sidebar_position: 5
---

# Dto

Um **Dto** (Data Transfer Object) é um Value Object especializado para transporte de dados. Há três classes base:

| Classe | Uso | Campos |
|--------|-----|--------|
| `Dto` | Transporte de dados fora de um request HTTP | Livres |
| `DtoReq` | Request HTTP | `body?`, `headers?`, `query?`, `params?` |
| `DtoRes` | Response HTTP | `status`, `body?`, `headers?`, `query?`, `params?` |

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

## Comparação

Por herdar de `ValueObject`, o Dto utiliza comparação estrutural de todos os campos, inclusive `private` e `redacted`:

```typescript
dto1.equals(dto2); // true se todos os campos forem idênticos
```
