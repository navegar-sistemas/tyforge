---
title: Repository
sidebar_position: 1
---

# Repository

O TyForge define classes abstratas de repositório para a camada de persistência, seguindo o padrão Repository do DDD. A hierarquia de classes fornece contratos completos para operações de leitura e CRUD com suporte a paginação.

## Hierarquia de classes

```
Repository (base abstrata)            — exists e existsMany
├── RepositoryRead<TOutput, TFilter>  — somente leitura
├── RepositoryWrite<T>                — somente escrita
└── RepositoryCrud<T>                 — leitura + escrita
```

As três classes estendem `Repository` diretamente. `RepositoryCrud` declara os métodos de leitura e de escrita por conta própria, sem herdar de `RepositoryRead` nem de `RepositoryWrite`.

## Classes

Os IDs são do tipo `TEntityId` (`FId | FIdSeq`).

### Repository

Classe base, com a verificação de existência herdada por todas as outras:

```typescript
abstract class Repository {
  abstract exists(id: TEntityId): ResultPromise<FBoolean, Exceptions>;
  abstract existsMany(ids: TEntityId[]): ResultPromise<Map<string, FBoolean>, Exceptions>;
}
```

### RepositoryRead

Classe abstrata somente-leitura:

```typescript
abstract class RepositoryRead<
  TOutput,
  TFilter = Record<string, unknown>,
> extends Repository {
  abstract findById(id: TEntityId): ResultPromise<TOutput | null, Exceptions>;
  abstract findAll(params?: IPaginationParams): ResultPromise<Paginated<TOutput>, Exceptions>;
  abstract count(filter?: TFilter): ResultPromise<FInt, Exceptions>;
}
```

### RepositoryWrite

Classe abstrata somente-escrita:

```typescript
abstract class RepositoryWrite<T> extends Repository {
  abstract create(entity: T): ResultPromise<T, Exceptions>;
  abstract createMany(entities: T[]): ResultPromise<T[], Exceptions>;
  abstract update(entity: T): ResultPromise<T, Exceptions>;
  abstract updateMany(entities: T[]): ResultPromise<T[], Exceptions>;
  abstract delete(id: TEntityId): ResultPromise<void, Exceptions>;
  abstract deleteMany(ids: TEntityId[]): ResultPromise<void, Exceptions>;
}
```

### RepositoryCrud

Classe abstrata completa para repositórios com leitura e escrita:

```typescript
abstract class RepositoryCrud<T> extends Repository {
  abstract findById(id: TEntityId): ResultPromise<T | null, Exceptions>;
  abstract findAll(params?: IPaginationParams): ResultPromise<Paginated<T>, Exceptions>;
  abstract count(filter?: Record<string, unknown>): ResultPromise<FInt, Exceptions>;
  abstract create(entity: T): ResultPromise<T, Exceptions>;
  abstract createMany(entities: T[]): ResultPromise<T[], Exceptions>;
  abstract update(entity: T): ResultPromise<T, Exceptions>;
  abstract updateMany(entities: T[]): ResultPromise<T[], Exceptions>;
  abstract delete(id: TEntityId): ResultPromise<void, Exceptions>;
  abstract deleteMany(ids: TEntityId[]): ResultPromise<void, Exceptions>;
}
```

## Métodos

| Método | Retorno | Descrição |
|--------|---------|-----------|
| `findById(id)` | `ResultPromise<T \| null>` | Busca por ID. Retorna `null` se não encontrado |
| `findAll(params?)` | `ResultPromise<Paginated<T>>` | Lista com paginação opcional |
| `count(filter?)` | `ResultPromise<FInt>` | Contagem total de registros |
| `create(entity)` | `ResultPromise<T>` | Cria um registro |
| `createMany(entities)` | `ResultPromise<T[]>` | Cria múltiplos registros |
| `update(entity)` | `ResultPromise<T>` | Atualiza um registro |
| `updateMany(entities)` | `ResultPromise<T[]>` | Atualiza múltiplos registros |
| `delete(id)` | `ResultPromise<void>` | Remove um registro por ID |
| `deleteMany(ids)` | `ResultPromise<void>` | Remove múltiplos registros por IDs |
| `exists(id)` | `ResultPromise<FBoolean>` | Verifica existência de um registro |
| `existsMany(ids)` | `ResultPromise<Map<string, FBoolean>>` | Verifica existência de múltiplos registros. A chave é o valor do ID |

Todos os métodos retornam `ResultPromise<T, Exceptions>`, que é um alias para `Promise<Result<T, Exceptions>>`.

## Paginação

### IPaginationParams

Parâmetros de paginação aceitos pelo `findAll`:

```typescript
interface IPaginationParams {
  page: FPageNumber;
  pageSize: FPageSize;   // 1 a 100
  sortBy?: FString;
  sortOrder?: FSortOrder; // "asc" ou "desc"
}
```

### Paginated

`Paginated<T>` é um ValueObject que encapsula o resultado paginado. Possui factory methods `create` e `assign` compatíveis com o schema do TyForge. A propriedade `totalPages` é derivada automaticamente a partir de `totalItems` e `pageSize` (`Math.ceil(totalItems / pageSize)`).

```typescript
class Paginated<T = unknown> extends ValueObject<TPaginatedProps, TPaginatedJson> {
  protected readonly _classInfo: TClassInfo;

  readonly items: T[];
  readonly totalItems: FInt;
  readonly totalPages: FInt;
  readonly page: FPageNumber;
  readonly pageSize: FPageSize;

  static create<T = unknown, TItem = unknown>(
    raw: T,
    fieldPath?: string,
  ): Result<Paginated<TItem>, Exceptions>;

  static assign<T = unknown, TItem = unknown>(
    raw: T,
    fieldPath?: string,
  ): Result<Paginated<TItem>, Exceptions>;
}
```

`create` e `assign` recebem valores primitivos: `{ items, totalItems, page, pageSize }`. O segundo parâmetro de tipo é o tipo dos itens (`Paginated.create<unknown, User>(...)`), que não são validados.

## Convenção de nomenclatura

Repositórios usam o prefixo `Repository` seguido do nome do agregado:

| Repositório | Agregado |
|-------------|----------|
| `RepositoryUser` | `User` |
| `RepositoryOrder` | `Order` |
| `RepositoryProduct` | `Product` |

## Exemplo completo

```typescript
import {
  FId, FInt, FBoolean, FPageNumber, FPageSize, Paginated, RepositoryCrud,
  isFailure, ok, err,
  Exceptions, ExceptionBusiness,
} from "tyforge";
import type { ResultPromise, IPaginationParams } from "tyforge";
import { User } from "./user.aggregate";
import type { TUserJson } from "./user.aggregate";

class RepositoryUser extends RepositoryCrud<User> {
  private readonly storage = new Map<string, TUserJson>();

  async findById(id: FId): ResultPromise<User | null, Exceptions> {
    const data = this.storage.get(id.getValue());
    if (!data) return ok(null);
    return User.assign(data);
  }

  async findAll(params?: IPaginationParams): ResultPromise<Paginated<User>, Exceptions> {
    const allData = [...this.storage.values()];
    const total = allData.length;

    // FPageSize accepts 1 to 100, so the default is the largest page
    const page = params?.page ?? FPageNumber.createOrThrow(1);
    const pageSize = params?.pageSize ?? FPageSize.createOrThrow(100);
    const start = (page.getValue() - 1) * pageSize.getValue();
    const pageData = allData.slice(start, start + pageSize.getValue());

    const users: User[] = [];
    for (const data of pageData) {
      const result = User.assign(data);
      if (isFailure(result)) return result;
      users.push(result.value);
    }

    return Paginated.create<unknown, User>({
      items: users,
      totalItems: total,
      page: page.getValue(),
      pageSize: pageSize.getValue(),
    });
  }

  async create(entity: User): ResultPromise<User, Exceptions> {
    const json = entity.serialize("redacted");
    if (!json.id) return err(ExceptionBusiness.invalidBusinessRule("entidade sem id"));
    if (this.storage.has(json.id)) return err(ExceptionBusiness.duplicateEntry("id"));
    this.storage.set(json.id, json);
    return ok(entity);
  }

  async createMany(entities: User[]): ResultPromise<User[], Exceptions> {
    const saved: User[] = [];
    for (const entity of entities) {
      const result = await this.create(entity);
      if (isFailure(result)) return result;
      saved.push(result.value);
    }
    return ok(saved);
  }

  async update(entity: User): ResultPromise<User, Exceptions> {
    const json = entity.serialize("redacted");
    if (!json.id || !this.storage.has(json.id)) {
      return err(ExceptionBusiness.notFound("User"));
    }
    this.storage.set(json.id, json);
    return ok(entity);
  }

  async updateMany(entities: User[]): ResultPromise<User[], Exceptions> {
    const updated: User[] = [];
    for (const entity of entities) {
      const result = await this.update(entity);
      if (isFailure(result)) return result;
      updated.push(result.value);
    }
    return ok(updated);
  }

  async delete(id: FId): ResultPromise<void, Exceptions> {
    if (!this.storage.has(id.getValue())) {
      return err(ExceptionBusiness.notFound("User"));
    }
    this.storage.delete(id.getValue());
    return ok(undefined);
  }

  async deleteMany(ids: FId[]): ResultPromise<void, Exceptions> {
    for (const id of ids) {
      const result = await this.delete(id);
      if (isFailure(result)) return result;
    }
    return ok(undefined);
  }

  async exists(id: FId): ResultPromise<FBoolean, Exceptions> {
    return ok(FBoolean.createOrThrow(this.storage.has(id.getValue())));
  }

  async existsMany(ids: FId[]): ResultPromise<Map<string, FBoolean>, Exceptions> {
    const result = new Map<string, FBoolean>();
    for (const id of ids) {
      result.set(id.getValue(), FBoolean.createOrThrow(this.storage.has(id.getValue())));
    }
    return ok(result);
  }

  async count(): ResultPromise<FInt, Exceptions> {
    return ok(FInt.createOrThrow(this.storage.size));
  }
}
```

## Uso com paginação

```typescript
import { FPageNumber, FPageSize, isSuccess } from "tyforge";

const repo = new RepositoryUser();

// Sem parâmetros — primeira página, com até 100 itens
const all = await repo.findAll();
if (isSuccess(all)) {
  console.log(all.value.items.length);              // até 100 itens
  console.log(all.value.totalItems.getValue());     // total de registros
}

// Com paginação — 10 itens por página, página 2
const page2 = await repo.findAll({
  page: FPageNumber.createOrThrow(2),
  pageSize: FPageSize.createOrThrow(10),
});
if (isSuccess(page2)) {
  console.log(page2.value.items.length);            // até 10 itens
  console.log(page2.value.page.getValue());         // 2
  console.log(page2.value.totalPages.getValue());   // Math.ceil(totalItems / 10)
}
```

## Próximos passos

- [Mapper](/guia/application/mapper) — conversão Domain e Persistence usada pelo Repository
- [UseCase](/guia/application/use-case) — orquestração que utiliza o Repository
- [Aggregate](/guia/domain-models/aggregate) — domain model armazenado pelo Repository
