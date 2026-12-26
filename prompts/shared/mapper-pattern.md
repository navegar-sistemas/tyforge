# Padrão Mapper — TyForge

## O que é

O Mapper converte dados entre duas representações:

- **Domain** → objeto rico com TypeFields, regras de negócio, Result pattern
- **Persistence** → objeto plain com primitivos (o que o banco/ORM entende)

O Mapper é a ponte entre as duas camadas. Ele NÃO contém lógica de negócio — apenas converte.

## Interface IMapper

```typescript
// Exportada por "tyforge": import type { IMapper } from "tyforge";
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

## Quando usar

```
[Banco/ORM] → toDomain() → [Domain Model] → toPersistence() → [Banco/ORM]
```

- **Leitura**: banco retorna row plain → `toDomain()` → Aggregate com TypeFields
- **Escrita**: domain model → `toPersistence()` → row plain para o banco
- **Listagem**: banco retorna rows → `toDomainMany()` → array de domain models
- **Paginação**: banco retorna página → `toDomainPaginated()` → `Paginated<Domain>`

## Implementação completa

### 1. Definir o Aggregate e seu schema

```typescript
import {
  Aggregate, SchemaBuilder, FString, FEmail, FId, FInt,
  isFailure, ok, err,
} from "tyforge";
import type {
  ISchema, InferProps, InferJson, Result, Exceptions,
} from "tyforge";

const userSchema = {
  id: { type: FId, required: false },
  name: { type: FString },
  email: { type: FEmail },
  age: { type: FInt },
} satisfies ISchema;

type TUserProps = InferProps<typeof userSchema>;
type TUserJson = InferJson<typeof userSchema>;

const userValidator = SchemaBuilder.compile(userSchema);

class User extends Aggregate<TUserProps, TUserJson>
  implements TUserProps {
  readonly id: FId | undefined;
  readonly name: FString;
  readonly email: FEmail;
  readonly age: FInt;

  protected readonly _classInfo = {
    name: "User",
    version: "1.0.0",
    description: "User",
  };

  private constructor(props: TUserProps) {
    super();
    this.id = props.id;
    this.name = props.name;
    this.email = props.email;
    this.age = props.age;
  }

  static create(data: {
    name: FString;
    email: FEmail;
    age: FInt;
  }): Result<User, Exceptions> {
    return ok(new User({
      id: FId.generate(),
      ...data,
    }));
  }

  static assign(data: TUserJson): Result<User, Exceptions> {
    const result = userValidator.assign(data);
    if (isFailure(result)) return result;
    return ok(new User(result.value));
  }
}
```

### 2. Implementar o Mapper

```typescript
import { ok, all, isFailure, Paginated } from "tyforge";
import type {
  IMapper, Result, Exceptions,
} from "tyforge";

class MapperUser implements IMapper<User, TUserJson> {

  // Banco → Domain (hidratação)
  toDomain(raw: TUserJson): Result<User, Exceptions> {
    return User.assign(raw);
  }

  // Banco → Domain (batch)
  toDomainMany(
    raw: TUserJson[],
  ): Result<User[], Exceptions> {
    return all(raw.map((r) => this.toDomain(r)));
  }

  // Domain → Banco (persistência)
  toPersistence(
    domain: User,
  ): Result<TUserJson, Exceptions> {
    return ok(domain.serialize("redacted"));
  }

  // Domain → Banco (batch)
  toPersistenceMany(
    domains: User[],
  ): Result<TUserJson[], Exceptions> {
    return all(domains.map((d) => this.toPersistence(d)));
  }

  // Banco → Domain (paginado)
  toDomainPaginated(
    raw: Paginated<TUserJson>,
  ): Result<Paginated<User>, Exceptions> {
    const items = this.toDomainMany(raw.items);
    if (isFailure(items)) return items;
    return Paginated.create({
      items: items.value,
      totalItems: raw.totalItems.getValue(),
      page: raw.page.getValue(),
      pageSize: raw.pageSize.getValue(),
    });
  }
}
```

### 3. Usar no Repository

```typescript
class RepositoryUser extends RepositoryCrud<User> {
  constructor(
    private readonly mapper: MapperUser,
    private readonly prisma: PrismaClient,
  ) {
    super();
  }

  async findById(
    id: TEntityId,
  ): ResultPromise<User | null, Exceptions> {
    const raw = await this.prisma.user.findUnique({
      where: { id: id.getValue() },
    });
    if (!raw) return ok(null);
    return this.mapper.toDomain(raw);
  }

  async findAll(
    params?: IPaginationParams,
  ): ResultPromise<Paginated<User>, Exceptions> {
    const page = params?.page.getValue() ?? 1;
    const pageSize = params?.pageSize.getValue() ?? 20;
    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.user.count(),
    ]);

    const paginated = Paginated.create<unknown, TUserJson>({
      items: rows,
      totalItems: total,
      page,
      pageSize,
    });
    if (isFailure(paginated)) return paginated;

    return this.mapper.toDomainPaginated(paginated.value);
  }

  async create(
    user: User,
  ): ResultPromise<User, Exceptions> {
    const data = this.mapper.toPersistence(user);
    if (isFailure(data)) return data;
    await this.prisma.user.create({ data: data.value });
    return ok(user);
  }

  // ... demais métodos abstratos de RepositoryCrud
}
```

## Regras

1. **Um Mapper por Aggregate** — `MapperUser`, `MapperOrder`, `MapperPayment`
2. **Prefixo `Mapper`** — `MapperUser`, nunca `UserMapper`
3. **Sem lógica de negócio** — o Mapper só converte, nunca valida regras
4. **`toDomain()` usa `assign()`** — hidratação do banco, não `create()` (que aplica regras de negócio)
5. **`toPersistence()` usa `serialize("redacted")`** — deep unwrap de TypeFields para primitivos, com todos os campos; os outros níveis gravariam `"[REDACTED]"` no lugar dos campos `private` e `redacted`
6. **Result em tudo** — se a conversão falhar (dado corrompido no banco), retorna `err()` em vez de throw
7. **`all()` para batch** — `toDomainMany` e `toPersistenceMany` usam `all()` que falha no primeiro erro
8. **Mapper NÃO monta DtoRes** — DtoRes é responsabilidade do controller/use-case, não do mapper. `fromDomain()` é um factory que a sua classe `DtoRes` declara e que retorna `Result`; a base não o oferece

## Fluxo completo

```
Request HTTP
  │
  ▼
Controller
  │ cria DtoReq.create(body) — valida primitivos
  ▼
UseCase.execute(dto)
  │ cria Aggregate.create(typeFields) — regras de negócio
  ▼
Repository.create(aggregate)
  │ mapper.toPersistence(aggregate) — domain → plain
  │ prisma/typeorm.create(plain) — persiste
  ▼
Response
  │ aggregate.toJSON() ou DtoRes.fromDomain(aggregate)
  ▼
JSON para o cliente
```

```
Request HTTP (GET)
  │
  ▼
Controller
  │
  ▼
UseCase.execute(dto)
  │
  ▼
Repository.findById(id)
  │ prisma/typeorm.findUnique() — retorna plain
  │ mapper.toDomain(plain) — plain → domain (assign)
  ▼
Response
  │ aggregate.toJSON() ou DtoRes.fromDomain(aggregate)
  ▼
JSON para o cliente
```

## Erros comuns

**Usar `create()` em vez de `assign()` no `toDomain()`:**

```typescript
// ❌ ERRADO — create() aplica regras de negócio
// O banco pode ter dados antigos que não passam nas regras atuais
toDomain(raw: TUserJson): Result<User, Exceptions> {
  return User.create(raw);
}

// ✅ CORRETO — assign() hidrata sem regras de negócio
toDomain(raw: TUserJson): Result<User, Exceptions> {
  return User.assign(raw);
}
```

**Usar o domain model como ORM entity:**

```typescript
// ❌ ERRADO — TypeORM/Prisma não entende TypeFields
@Entity("users")
class User extends Aggregate<...> {
  @Column()
  name: FString; // TypeORM não sabe serializar isso
}

// ✅ CORRETO — ORM entity separada com primitivos
@Entity("users")
class UserOrmEntity {
  @Column()
  name: string; // primitivo plain
}

// Mapper converte entre as duas representações
```

**Montar DtoRes dentro do Mapper:**

```typescript
// ❌ ERRADO — Mapper não deve conhecer DTOs de response
class MapperUser {
  toResponse(domain: User): DtoResUser { ... }
}

// ✅ CORRETO — DtoRes montado no controller/use-case
const user = await this.useCase.execute(dto);
const response = DtoResUser.fromDomain(user);
if (isFailure(response)) throw response.error;
return response.value.toJSON();
```
