# Padrão Repository — TyForge (React Native)

## O que é

O Repository abstrai o acesso a dados (API, cache) e expõe operações **genéricas padronizadas** — nunca métodos específicos de negócio. Métodos específicos ficam no UseCase.

## Regra de ouro

- Repository **segue a interface padrão** do TyForge (`RepositoryCrud`, `RepositoryRead`, `RepositoryWrite`)
- Repository **retorna** Aggregates (raiz do domínio)
- Repository **recebe** domain models ou `TEntityId` como input
- Repository **nunca** tem métodos de negócio (`tedTransfer`, `walletSearch`, `loadBanks`)
- Repository **nunca** chama SchemaBuilder direto — quem valida é o `assign()` do domain model
- Repository **sempre** trabalha com Aggregates (raiz) — nunca Entities ou ValueObjects diretamente
- Entities vivem dentro de Aggregates — não tem Repository próprio
- ValueObjects compõem Aggregates e Entities — não tem Repository próprio
- UseCase **orquestra** chamadas específicas usando os métodos genéricos do Repository

## Hierarquia de Repositories do TyForge

```
Repository (base)
  ├── exists(id)
  └── existsMany(ids)

RepositoryRead<T> extends Repository
  ├── findById(id)
  ├── findAll(params?)
  └── count(filter?)

RepositoryWrite<T> extends Repository
  ├── create(entity)
  ├── createMany(entities)
  ├── update(entity)
  ├── updateMany(entities)
  ├── delete(id)
  └── deleteMany(ids)

RepositoryCrud<T> extends Repository
  (combina Read + Write em uma classe)
```

Todos esses métodos são abstratos: a classe concreta implementa cada um, inclusive `exists` e `existsMany`.

Escolher a interface adequada:
- **Somente leitura** (consultar bancos, buscar extrato) → `RepositoryRead`
- **Somente escrita** (enviar transferência) → `RepositoryWrite`
- **CRUD completo** → `RepositoryCrud`

## Erros comuns

### Métodos específicos no Repository

```typescript
// ❌ ERRADO — Repository com métodos de negócio
class RepositoryTransfer {
  async tedTransfer(input: { ... }) { ... }
  async loadBanks() { ... }
  async walletSearch(value, type) { ... }
  async walletTransfer(input: { ... }) { ... }
}

// ✅ CORRETO — Repositories genéricos por Aggregate root
class RepositoryInstitution extends RepositoryRead<Institution> {
  // findAll() retorna todos os bancos
  // findById() busca banco por id
  // Só os métodos do contrato — zero métodos custom
}

class RepositoryTransfer extends RepositoryWrite<Transfer> {
  // create() envia a transferência
  // Só os métodos do contrato — zero métodos custom
}

class RepositoryExtract extends RepositoryRead<Extract> {
  // findAll(params) retorna extrato paginado
  // Extract é o Aggregate root, ExtractItem é Entity dentro dele
  // Só os métodos do contrato — zero métodos custom
}
```

### Validação manual em vez de domain model

```typescript
// ❌ ERRADO — typeof, isRecord, deepProp
const tedData = deepProp(result.value, "tedTransferir", "data");
if (!isRecord(tedData)) return err(ExceptionApi.invalidResponse());
const status = tedData["status"];
if (typeof status !== "number") return err(...);

// ✅ CORRETO — domain model valida internamente
return Transfer.assign(result.value?.tedTransferir?.data);
```

### Exceptions customizadas

```typescript
// ❌ ERRADO
import { ExceptionApi } from "../../domain/exceptions/AppExceptions";
return err(ExceptionApi.create(result.error.detail));

// ✅ CORRETO — Exceptions nativas do TyForge
// O Result do ServiceGraphQL já contém Exceptions tipadas
// Propagar direto: if (isFailure(result)) return result;
```

### Objetos montados manualmente

```typescript
// ❌ ERRADO — montando campo a campo com typeof
return ok(banks.filter(isRecord).map((b) => ({
  ispb: typeof b["ispb"] === "string" ? b["ispb"] : "",
  name: typeof b["name"] === "string" ? b["name"] : "",
})));

// ✅ CORRETO — Mapper converte (sempre)
return mapperInstitution.toDomainMany(banks);
```

## Implementação correta

### 1. Domain models com schema interno

O schema e o validator ficam dentro do domain model:

```typescript
// domain/institution.aggregate.ts
import {
  Aggregate, SchemaBuilder, FString, FIdSeq,
  isFailure, ok,
} from "tyforge";
import type {
  ISchema, InferProps, InferJson,
  Result, Exceptions,
} from "tyforge";

const institutionSchema = {
  id: { type: FIdSeq, required: false },
  ispb: { type: FString },
  name: { type: FString },
  code: { type: FString },
} satisfies ISchema;

type TInstitutionProps = InferProps<typeof institutionSchema>;
export type TInstitutionJson = InferJson<typeof institutionSchema>;

const institutionValidator = SchemaBuilder.compile(institutionSchema);

export class Institution extends Aggregate<
  TInstitutionProps,
  TInstitutionJson
> implements TInstitutionProps {
  readonly id: FIdSeq | undefined;
  readonly ispb: FString;
  readonly name: FString;
  readonly code: FString;

  protected readonly _classInfo = {
    name: "Institution",
    version: "1.0.0",
    description: "Bank institution",
  };

  private constructor(props: TInstitutionProps) {
    super();
    this.id = props.id;
    this.ispb = props.ispb;
    this.name = props.name;
    this.code = props.code;
  }

  static create(
    data: unknown,
  ): Result<Institution, Exceptions> {
    const result = institutionValidator.create(data);
    if (isFailure(result)) return result;
    return ok(new Institution(result.value));
  }

  static assign(
    data: unknown,
  ): Result<Institution, Exceptions> {
    const result = institutionValidator.assign(data);
    if (isFailure(result)) return result;
    return ok(new Institution(result.value));
  }
}
```

### 2. Mapper — converte entre API e domain model

O Mapper chama `assign()` internamente. O Repository nunca chama `assign()` direto.

```typescript
// infra/mapper-institution.ts
import { ok, all, isFailure, Paginated } from "tyforge";
import type {
  IMapper, Result, Exceptions,
} from "tyforge";
import { Institution } from "@core/domain/institution.aggregate";
import type { TInstitutionJson } from "@core/domain/institution.aggregate";

export class MapperInstitution
  implements IMapper<Institution, TInstitutionJson>
{
  toDomain(
    raw: TInstitutionJson,
  ): Result<Institution, Exceptions> {
    return Institution.assign(raw);
  }

  toDomainMany(
    raw: TInstitutionJson[],
  ): Result<Institution[], Exceptions> {
    return all(raw.map((r) => this.toDomain(r)));
  }

  toPersistence(
    domain: Institution,
  ): Result<TInstitutionJson, Exceptions> {
    return ok(domain.serialize("redacted"));
  }

  toPersistenceMany(
    domains: Institution[],
  ): Result<TInstitutionJson[], Exceptions> {
    return all(
      domains.map((d) => this.toPersistence(d)),
    );
  }

  toDomainPaginated(
    raw: Paginated<TInstitutionJson>,
  ): Result<Paginated<Institution>, Exceptions> {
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

### 3. Repository genérico — usa Mapper

```typescript
// infra/repository-institution.ts
import {
  isFailure, isSuccess, ok, err,
  ExceptionUnexpected, FBoolean, FInt, Paginated,
} from "tyforge";
import type {
  Exceptions, Result, ResultPromise, TEntityId,
  IPaginationParams,
} from "tyforge";
import { RepositoryRead } from "tyforge";
import { graphqlService } from "../api/graphqlService";
import { INSTITUTION_LIST_QUERY } from "../api/queries";
import type { Institution } from "@core/domain/institution.aggregate";
import { MapperInstitution } from "./mapper-institution";
import { useTransferStore } from "../stores/transfer.store";

export class RepositoryInstitution
  extends RepositoryRead<Institution>
{
  private readonly mapper = new MapperInstitution();

  async exists(
    id: TEntityId,
  ): ResultPromise<FBoolean, Exceptions> {
    const result = await this.findById(id);
    if (isFailure(result)) return result;
    return ok(
      FBoolean.createOrThrow(result.value !== null),
    );
  }

  async existsMany(
    ids: TEntityId[],
  ): ResultPromise<Map<string, FBoolean>, Exceptions> {
    const map = new Map<string, FBoolean>();
    for (const id of ids) {
      const result = await this.exists(id);
      if (isFailure(result)) return result;
      map.set(String(id.getValue()), result.value);
    }
    return ok(map);
  }

  async findById(
    id: TEntityId,
  ): ResultPromise<Institution | null, Exceptions> {
    const cached =
      useTransferStore.getState().banks;
    const found = cached.find(
      (b) => b.id === id.getValue(),
    );
    if (found) return this.mapper.toDomain(found);
    return ok(null);
  }

  async findAll(
    params?: IPaginationParams,
  ): ResultPromise<Paginated<Institution>, Exceptions> {
    const cached =
      useTransferStore.getState().banks;
    if (cached.length > 0) {
      const banks = this.mapper.toDomainMany(cached);
      if (isFailure(banks)) return banks;
      return this.paginate(banks.value, params);
    }

    const result = await graphqlService.doQuery(
      INSTITUTION_LIST_QUERY,
    );
    if (isFailure(result)) return result;

    const rawBanks = result.value?.tedIspb;
    if (!Array.isArray(rawBanks)) {
      return err(
        ExceptionUnexpected.create({
          message:
            "RepositoryInstitution.findAll: expected array from API",
        }),
      );
    }

    const banks = this.mapper.toDomainMany(rawBanks);
    if (isFailure(banks)) return banks;

    // Cacheia primitivos na store
    const persisted =
      this.mapper.toPersistenceMany(banks.value);
    if (isSuccess(persisted)) {
      useTransferStore
        .getState()
        .setBanks(persisted.value);
    }

    return this.paginate(banks.value, params);
  }

  // FPageSize aceita de 1 a 100
  private paginate(
    items: Institution[],
    params?: IPaginationParams,
  ): Result<Paginated<Institution>, Exceptions> {
    const page = params?.page.getValue() ?? 1;
    const pageSize = params?.pageSize.getValue() ?? 100;
    const start = (page - 1) * pageSize;
    return Paginated.create<unknown, Institution>({
      items: items.slice(start, start + pageSize),
      totalItems: items.length,
      page,
      pageSize,
    });
  }

  async count(): ResultPromise<FInt, Exceptions> {
    const result = await this.findAll();
    if (isFailure(result)) return result;
    return ok(result.value.totalItems);
  }
}
```

### 4. UseCase orquestra a lógica específica

Métodos específicos de negócio ficam no UseCase, não no Repository:

```typescript
// use-cases/ted-transfer.use-case.ts
import { isFailure, err } from "tyforge";
import type { Exceptions, ResultPromise } from "tyforge";
import { ExceptionAuth } from "tyforge";
import { biometrics } from "@core/security/biometrics";
import type { DtoReqTedTransfer } from "@core/dtos/dto-req-ted-transfer";
import { Transfer } from "@core/domain/transfer.aggregate";
import type { RepositoryTransfer } from "@infra/repository-transfer";

export class TedTransferUseCase {
  constructor(
    private readonly repository: RepositoryTransfer,
  ) {}

  async execute(
    dto: DtoReqTedTransfer,
  ): ResultPromise<Transfer, Exceptions> {
    // Regra de negócio: biometria
    const bioAvailable =
      await biometrics.isAvailable();
    if (bioAvailable) {
      const authenticated =
        await biometrics.authenticate(
          "Confirme sua identidade",
        );
      if (!authenticated) {
        return err(
          ExceptionAuth.invalidCredentials(),
        );
      }
    }

    // Repository.create() — método genérico
    const transfer = Transfer.create({
      bankIspb: dto.bankIspb,
      branch: dto.branch,
      account: dto.account,
      value: dto.value,
    });
    if (isFailure(transfer)) return transfer;

    return this.repository.create(transfer.value);
  }
}
```

### 5. DtoReq para input do UseCase

```typescript
// dtos/dto-req-ted-transfer.ts
import {
  Dto, SchemaBuilder,
  FBankCode, FBankBranch,
  FBankAccountNumber, FBankAccountType,
  FMoney, FString, FFullName,
  FDocumentCpfOrCnpj, FTransactionPassword,
  FTotpCode,
  isFailure, ok, err,
} from "tyforge";
import type {
  ISchema, InferProps, InferJson,
  Result, Exceptions,
} from "tyforge";

const schema = {
  bankIspb: { type: FBankCode },
  branch: { type: FBankBranch },
  account: { type: FBankAccountNumber },
  accountType: { type: FBankAccountType },
  value: { type: FMoney },
  description: { type: FString, required: false },
  recipientName: { type: FFullName, required: false },
  recipientCpfCnpj: {
    type: FDocumentCpfOrCnpj,
    required: false,
  },
  transactionPassword: {
    type: FTransactionPassword,
    required: false,
  },
  totpCode: { type: FTotpCode, required: false },
} satisfies ISchema;

type TProps = InferProps<typeof schema>;
type TJson = InferJson<typeof schema>;

const validator = SchemaBuilder.compile(schema);

export class DtoReqTedTransfer extends Dto<
  TProps,
  TJson
> {
  readonly bankIspb: FBankCode;
  readonly branch: FBankBranch;
  readonly account: FBankAccountNumber;
  readonly accountType: FBankAccountType;
  readonly value: FMoney;
  readonly description: FString | undefined;
  readonly recipientName: FFullName | undefined;
  readonly recipientCpfCnpj:
    | FDocumentCpfOrCnpj
    | undefined;
  readonly transactionPassword:
    | FTransactionPassword
    | undefined;
  readonly totpCode: FTotpCode | undefined;

  protected readonly _classInfo = {
    name: "DtoReqTedTransfer",
    version: "1.0.0",
    description: "TED transfer request",
  };

  private constructor(props: TProps) {
    super();
    this.bankIspb = props.bankIspb;
    this.branch = props.branch;
    this.account = props.account;
    this.accountType = props.accountType;
    this.value = props.value;
    this.description = props.description;
    this.recipientName = props.recipientName;
    this.recipientCpfCnpj = props.recipientCpfCnpj;
    this.transactionPassword =
      props.transactionPassword;
    this.totpCode = props.totpCode;
  }

  static create(
    data: Record<string, unknown>,
  ): Result<DtoReqTedTransfer, Exceptions> {
    const result = validator.create(data);
    if (isFailure(result)) return err(result.error);
    return ok(new DtoReqTedTransfer(result.value));
  }
}
```

## Mapper obrigatório

O Repository **sempre** usa Mapper para converter dados. Nunca chama `assign()` direto.

```typescript
// ❌ ERRADO — assign() direto no Repository
return all(banks.map((b) => Institution.assign(b)));

// ✅ CORRETO — Mapper converte
return this.mapper.toDomainMany(banks);
```

O Mapper isola a conversão. Se o formato da API mudar, só o Mapper é alterado.

```typescript
// Mapper para formato compatível
class MapperInstitution implements IMapper<Institution, TInstitutionJson> {
  toDomain(raw: TInstitutionJson) {
    return Institution.assign(raw);
  }
  // ... demais métodos de IMapper
}

// Mapper para formato incompatível
class MapperInstitution implements IMapper<Institution, IExternalInstitutionModel> {
  toDomain(raw: IExternalInstitutionModel) {
    return Institution.assign({
      ispb: raw.cd_ispb,
      name: raw.nm_banco,
      code: raw.cd_banco,
    });
  }
  // ... demais métodos de IMapper
}
```

## Models — interfaces primitivas para cache e API

No frontend não existe ORM. A tipagem dos primitivos vem de duas fontes:

**1. Compatível com domain model** — reusar `TJson` do schema:

```typescript
import type { TInstitutionJson } from "@core/domain/institution.aggregate";

interface ITransferState {
  banks: TInstitutionJson[];  // reusa o tipo do schema
}
```

**2. Incompatível** — criar interface em `models/`:

```typescript
// models/extract-api-response.model.ts
export interface IExtractApiResponseModel {
  readonly id: number;
  readonly dt_lancamento: string;
  readonly descricao: string;
  readonly valor_centavos: number;
}
```

### Regra

- Se `TJson` bate com formato da API/cache → **reusar**
- Se a API retorna formato diferente → **criar** `IXxxModel` em `models/`

## Separação de responsabilidades

```
UI → Hook → UseCase → Repository → API
                         │
                         ├── findAll() — genérico
                         ├── findById() — genérico
                         ├── create() — genérico
                         └── (zero métodos de negócio)

UseCase:
  ├── tedTransfer(dto) — específico de negócio
  ├── walletTransfer(dto) — específico de negócio
  └── (regras: biometria, limites, validação cruzada)
```

| Camada | Métodos | Exemplo |
|--------|---------|---------|
| **Repository** | Genéricos (CRUD) | `findAll`, `findById`, `create`, `update`, `delete` |
| **UseCase** | Específicos de negócio | `tedTransfer`, `walletSearch`, `changePassword` |
| **Hook** | Orquestração UI | `loadBanks` (chama repo.findAll), `transfer` (chama useCase) |

## Revisão obrigatória da codebase

Após ler este prompt, revise TODOS os repositories do projeto:

1. Listar: `grep -rn "Repository" src/ --include="*.ts" -l`
2. Para cada repository:
   - [ ] Extends `RepositoryRead`, `RepositoryWrite` ou `RepositoryCrud` do TyForge
   - [ ] Sem métodos específicos de negócio (mover para UseCase)
   - [ ] Retorna Aggregates via Mapper (não objetos plain, não assign() direto)
   - [ ] Usa Exceptions nativas do TyForge (não customizadas)
   - [ ] Sem helpers manuais (deepProp, isRecord, resultHelpers)
   - [ ] Sem validação manual (typeof, Array.isArray para campos)
   - [ ] Models compatíveis reusam `TJson` do domain model
   - [ ] Models incompatíveis definidas em `models/`
   - [ ] Prefixo `Repository`: `RepositoryInstitution`, não `BankRepository`
3. Mover métodos específicos para UseCases
4. Criar domain models que não existem
5. Remover helpers que ficaram sem uso
6. Rodar `npm run typecheck` após cada correção
