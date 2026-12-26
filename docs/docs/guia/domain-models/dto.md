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

```typescript
import { DtoReq, FString, FId } from "tyforge";
import type { TDtoReqProps, TDtoReqPropsJson } from "tyforge";

// 1. Defina os tipos
interface IDtoReqCriarUsuarioProps extends TDtoReqProps {
  body: {
    nome: FString;
    email: FString;
  };
  params: {
    tenantId: FId;
  };
}

interface IDtoReqCriarUsuarioJson extends TDtoReqPropsJson {
  body: {
    nome: string;
    email: string;
  };
  params: {
    tenantId: string;
  };
}

// 2. Implemente o Dto
class DtoReqCriarUsuario extends DtoReq<IDtoReqCriarUsuarioProps, IDtoReqCriarUsuarioJson> {
  protected readonly _classInfo = {
    name: "DtoReqCriarUsuario",
    version: "1.0.0",
    description: "DTO para criação de usuário",
  };

  body: { nome: FString; email: FString };
  params: { tenantId: FId };

  private constructor(props: IDtoReqCriarUsuarioProps) {
    super();
    this.body = props.body;
    this.params = props.params;
  }

  static create(props: IDtoReqCriarUsuarioProps): DtoReqCriarUsuario {
    return new DtoReqCriarUsuario(props);
  }
}

// 3. Use o Dto
const dto = DtoReqCriarUsuario.create({
  body: {
    nome: FString.createOrThrow("Maria Silva"),
    email: FString.createOrThrow("maria@email.com"),
  },
  params: {
    tenantId: FId.generate(),
  },
});

// Serializar — TypeFields são desembrulhados automaticamente
const json = dto.toJSON();
// {
//   body: { nome: "Maria Silva", email: "maria@email.com" },
//   params: { tenantId: "uuid-aqui" }
// }
```

## Comparação

Por herdar de `ValueObject`, o Dto utiliza comparação estrutural de todos os campos, inclusive `private` e `redacted`:

```typescript
dto1.equals(dto2); // true se todos os campos forem idênticos
```

## Relação com Schema Builder

Dtos podem ser combinados com o `SchemaBuilder` para validar dados de entrada e construir o Dto de forma segura:

```typescript
import { SchemaBuilder, FString, FEmail } from 'tyforge';
import type { ISchema } from 'tyforge';

const schema = {
  nome:  { type: FString, required: true },
  email: { type: FEmail, required: true },
} satisfies ISchema;

const validator = SchemaBuilder.compile(schema);
const result = validator.create(requestBody);
// Result com TypeFields validados, prontos para construir o Dto
```
