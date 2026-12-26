---
title: Mapper
sidebar_position: 2
---

# Mapper

O `IMapper` é a interface que define a conversão bidirecional entre domain models e representações de persistência. Cada mapper possui responsabilidade única: converter um único tipo de agregado.

## Interface

```typescript
import type { Aggregate } from "tyforge";
import type { IEntityProps } from "tyforge";
import type { Result, Exceptions, Paginated } from "tyforge";

interface IMapper<
  TAggregate extends Aggregate<IEntityProps>,
  TPersistence,
> {
  toDomain(raw: TPersistence): Result<TAggregate, Exceptions>;
  toDomainMany(raw: TPersistence[]): Result<TAggregate[], Exceptions>;
  toPersistence(domain: TAggregate): Result<TPersistence, Exceptions>;
  toPersistenceMany(domains: TAggregate[]): Result<TPersistence[], Exceptions>;
  toDomainPaginated(raw: Paginated<TPersistence>): Result<Paginated<TAggregate>, Exceptions>;
}
```

## Métodos

| Método | Entrada | Saída | Descrição |
|--------|---------|-------|-----------|
| `toDomain` | `TPersistence` | `Result<TAggregate>` | Converte um registro de persistência para domain model |
| `toDomainMany` | `TPersistence[]` | `Result<TAggregate[]>` | Converte múltiplos registros para domain models |
| `toPersistence` | `TAggregate` | `Result<TPersistence>` | Converte um domain model para formato de persistência |
| `toPersistenceMany` | `TAggregate[]` | `Result<TPersistence[]>` | Converte múltiplos domain models para persistência |
| `toDomainPaginated` | `Paginated<TPersistence>` | `Result<Paginated<TAggregate>>` | Converte uma página inteira de registros para domain models |

Todos os métodos retornam `Result`, garantindo que erros de conversão (dados corrompidos no banco, campos faltando) são tratados explicitamente sem lançar exceções.

## Convenção de nomenclatura

Mappers seguem o prefixo `Mapper` seguido do nome do agregado:

| Mapper | Agregado |
|--------|----------|
| `MapperUser` | `User` |
| `MapperOrder` | `Order` |
| `MapperProduct` | `Product` |

## Exemplo completo

```typescript
import {
  isFailure, ok, all,
  Paginated, Exceptions,
} from "tyforge";
import type { IMapper, Result } from "tyforge";
import { User } from "./user.aggregate";
import type { TUserJson } from "./user.aggregate";

class MapperUser implements IMapper<User, TUserJson> {
  toDomain(raw: TUserJson): Result<User, Exceptions> {
    return User.assign(raw);
  }

  toDomainMany(raw: TUserJson[]): Result<User[], Exceptions> {
    return all(raw.map(r => this.toDomain(r)));
  }

  toPersistence(domain: User): Result<TUserJson, Exceptions> {
    // Every field: any other level would store "[REDACTED]"
    return ok(domain.serialize("redacted"));
  }

  toPersistenceMany(domains: User[]): Result<TUserJson[], Exceptions> {
    return all(domains.map(d => this.toPersistence(d)));
  }

  toDomainPaginated(raw: Paginated<TUserJson>): Result<Paginated<User>, Exceptions> {
    const result = this.toDomainMany(raw.items);
    if (isFailure(result)) return result;
    return Paginated.create<unknown, User>({
      items: result.value,
      totalItems: raw.totalItems.getValue(),
      page: raw.page.getValue(),
      pageSize: raw.pageSize.getValue(),
    });
  }
}
```

## toDomain vs toDomainMany

O `toDomainMany` usa o combinador `all()` do Result pattern. Se qualquer item falhar na conversão, o resultado inteiro é uma falha com o primeiro erro encontrado. Isso garante que uma lista de registros é completamente válida ou completamente rejeitada.

```typescript
toDomainMany(raw: TUserJson[]): Result<User[], Exceptions> {
  return all(raw.map(r => this.toDomain(r)));
}
```

## toDomainPaginated

O `toDomainPaginated` recebe um `Paginated<TPersistence>` e preserva os metadados de paginação (`totalItems`, `page`, `pageSize`) enquanto converte apenas os itens:

```typescript
toDomainPaginated(raw: Paginated<TUserJson>): Result<Paginated<User>, Exceptions> {
  const result = this.toDomainMany(raw.items);
  if (isFailure(result)) return result;
  return Paginated.create<unknown, User>({
    items: result.value,
    totalItems: raw.totalItems.getValue(),
    page: raw.page.getValue(),
    pageSize: raw.pageSize.getValue(),
  });
}
```

## DtoRes — quem monta a resposta

O mapper não é responsável por montar respostas de API. Essa responsabilidade é do `DtoRes`, montado pelo controller ou use case:

```typescript
import {
  DtoRes, SchemaBuilder, FString, FEmail, FBoolean, FHttpStatus,
  OHttpStatus, Exceptions, isFailure, ok,
} from "tyforge";
import type {
  ISchema, InferProps, InferJson, Result, TDtoResProps, TDtoResPropsJson,
} from "tyforge";
import { User } from "./user.aggregate";

const userProfileSchema = {
  id: { type: FString },
  fullName: { type: FString },
  email: { type: FEmail },
  isAdult: { type: FBoolean },
} satisfies ISchema;

const userProfileValidator = SchemaBuilder.compile(userProfileSchema);

interface TDtoResUserProfileProps extends TDtoResProps {
  body: InferProps<typeof userProfileSchema>;
}
interface TDtoResUserProfileJson extends TDtoResPropsJson {
  body: InferJson<typeof userProfileSchema>;
}

class DtoResUserProfile extends DtoRes<TDtoResUserProfileProps, TDtoResUserProfileJson> {
  readonly status: FHttpStatus;
  readonly body: TDtoResUserProfileProps["body"];

  protected readonly _classInfo = {
    name: "DtoResUserProfile",
    version: "1.0.0",
    description: "Resposta de perfil de usuário",
  };

  private constructor(props: TDtoResUserProfileProps) {
    super();
    this.status = props.status;
    this.body = props.body;
  }

  static fromDomain(domain: User): Result<DtoResUserProfile, Exceptions> {
    const result = userProfileValidator.create({
      id: domain.id?.getValue() ?? "",
      fullName: domain.name.getValue(),
      email: domain.email.getValue(),
      isAdult: domain.age.getValue() >= 18,
    });
    if (isFailure(result)) return result;
    return ok(new DtoResUserProfile({
      status: FHttpStatus.createOrThrow(OHttpStatus.OK),
      body: result.value,
    }));
  }
}
```

## Próximos passos

- [UseCase](/guia/application/use-case) — orquestração que usa o Mapper
- [Repository](/guia/infrastructure/repository) — interface de persistência que retorna dados para o Mapper
- [Aggregate](/guia/domain-models/aggregate) — domain model que o Mapper converte
