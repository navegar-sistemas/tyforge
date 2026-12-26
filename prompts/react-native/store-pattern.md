# Padrão Store (Zustand) — TyForge + React Native

## Regra de ouro

A store é **cache de dados primitivos + estado de UI**. Nada mais.

- **Armazena** primitivos plain (o que veio da API, o que vai para o cache)
- **Sem** lógica de negócio (validação, biometria, limpeza de máscara)
- **Sem** chamadas a repository/API
- **Sem** acoplamento com outras stores
- **Sem** domain models (Aggregates, TypeFields)

Aggregates são criados sob demanda pelo **Repository** (via Mapper) quando a UI precisa usar os dados. A store é apenas cache.

## Arquitetura

```
API (GraphQL/HTTP)
  ▼
Repository (extends RepositoryRead/Write/Crud)
  │ chama API → recebe primitivos
  │ Mapper converte → Aggregate
  │ toPersistence → guarda primitivos na Store
  │ retorna Result<Aggregate, Exceptions>
  ▼
Hook (useTransfer)
  │ chama repository (métodos genéricos: findAll, create)
  │ chama useCase (lógica de negócio)
  │ recebe Aggregates
  ▼
UI (Screen/Component)
  │ usa Aggregates do hook
  │ exibe com .formatted(), .getValue()
```

## Models — interfaces primitivas para cache

A store guarda primitivos. A tipagem vem de duas fontes:

### 1. Compatível com Aggregate — reusar `TJson`

Se o formato da API/cache é o mesmo do schema do Aggregate:

```typescript
// domain/institution.aggregate.ts já exporta:
export type TInstitutionJson =
  InferJson<typeof institutionSchema>;

// Na store — reusa direto, sem model extra:
import type {
  TInstitutionJson,
} from "@core/domain/institution.aggregate";

interface ITransferState {
  institutions: TInstitutionJson[];
}
```

### 2. Incompatível — criar em `models/`

Se a API retorna formato diferente do Aggregate:

```typescript
// models/transfer-result.model.ts
export interface ITransferResultModel {
  readonly status: number;
  readonly mensagem: string;
  readonly transactionId?: string;
}
```

### Regra

- `TJson` bate com API/cache → **reusar**
- API retorna formato diferente → **criar** `IXxxModel` em `models/`
- Models são interfaces `readonly` com primitivos
- Prefixo `I` + sufixo `Model`: `ITransferResultModel`

## Store — primitivos + estado de UI

```typescript
// stores/transfer.store.ts
import { create } from "zustand";
import type {
  TInstitutionJson,
} from "@core/domain/institution.aggregate";
import type {
  ITransferResultModel,
} from "@models/transfer-result.model";

interface ITransferState {
  institutions: TInstitutionJson[];
  filteredInstitutions: TInstitutionJson[];
  selectedInstitution: TInstitutionJson | null;
  result: ITransferResultModel | null;
  isLoading: boolean;
  error: string | null;
}

interface ITransferActions {
  setInstitutions: (
    items: TInstitutionJson[],
  ) => void;
  filterInstitutions: (query: string) => void;
  setSelectedInstitution: (
    item: TInstitutionJson,
  ) => void;
  setResult: (
    result: ITransferResultModel | null,
  ) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

const initialState: ITransferState = {
  institutions: [],
  filteredInstitutions: [],
  selectedInstitution: null,
  result: null,
  isLoading: false,
  error: null,
};

export const useTransferStore = create<
  ITransferState & ITransferActions
>((set, get) => ({
  ...initialState,

  setInstitutions: (items) => {
    set({
      institutions: items,
      filteredInstitutions: items,
    });
  },

  filterInstitutions: (query) => {
    const { institutions } = get();
    if (!query.trim()) {
      set({ filteredInstitutions: institutions });
      return;
    }
    const lower = query.toLowerCase();
    set({
      filteredInstitutions: institutions.filter(
        (b) =>
          b.name.toLowerCase().includes(lower) ||
          b.code.includes(lower),
      ),
    });
  },

  setSelectedInstitution: (item) => {
    set({ selectedInstitution: item });
  },

  setResult: (result) => {
    set({ result });
  },

  setLoading: (loading) => {
    set({ isLoading: loading });
  },

  setError: (error) => {
    set({ error });
  },

  reset: () => {
    set(initialState);
  },
}));
```

### O que NÃO entra na store

- `transfer()` — é orquestração, vai no hook
- `loadInstitutions()` — chama repository, vai no hook
- Validação de TOTP — é regra de negócio, vai no UseCase
- Biometria — é regra de negócio, vai no UseCase
- `removeMask()` — desnecessário com TypeFields
- `useHomeStore.getState().findBalance()` — acoplamento, vai no hook
- Magic numbers (`status === 200`) — vai no UseCase
- Domain models (Aggregates, TypeFields) — criados pelo Repository via Mapper

## Repository — genérico, com Mapper

O Repository extends `RepositoryRead`/`RepositoryWrite`/`RepositoryCrud` do TyForge. Métodos genéricos apenas (`findAll`, `findById`, `create`, etc.). Nunca métodos de negócio. Sempre usa Mapper — nunca `assign()` direto.

```typescript
// infra/repository-institution.ts
import {
  isFailure, ok, err, isSuccess,
  ExceptionUnexpected, FBoolean, FInt, Paginated,
} from "tyforge";
import type {
  Exceptions, Result, ResultPromise, TEntityId,
  IPaginationParams,
} from "tyforge";
import { RepositoryRead } from "tyforge";
import { graphqlService } from "../api/graphqlService";
import { INSTITUTION_LIST_QUERY } from "../api/queries";
import type {
  Institution,
} from "@core/domain/institution.aggregate";
import {
  MapperInstitution,
} from "./mapper-institution";
import {
  useTransferStore,
} from "../stores/transfer.store";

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
      useTransferStore.getState().institutions;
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
      useTransferStore.getState().institutions;
    if (cached.length > 0) {
      const items = this.mapper.toDomainMany(cached);
      if (isFailure(items)) return items;
      return this.paginate(items.value, params);
    }

    const result = await graphqlService.doQuery(
      INSTITUTION_LIST_QUERY,
    );
    if (isFailure(result)) return result;

    const raw = result.value?.institutions;
    if (!Array.isArray(raw)) {
      return err(
        ExceptionUnexpected.create({
          message:
            "RepositoryInstitution.findAll: expected array from API",
        }),
      );
    }

    const items = this.mapper.toDomainMany(raw);
    if (isFailure(items)) return items;

    const persisted =
      this.mapper.toPersistenceMany(items.value);
    if (isSuccess(persisted)) {
      useTransferStore
        .getState()
        .setInstitutions(persisted.value);
    }

    return this.paginate(items.value, params);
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

## UseCase — regras de negócio

Métodos específicos ficam no UseCase. O UseCase chama métodos genéricos do Repository:

```typescript
// use-cases/ted-transfer.use-case.ts
import { isFailure, err } from "tyforge";
import type { Exceptions, ResultPromise } from "tyforge";
import { ExceptionAuth } from "tyforge";
import { biometrics } from "@core/security/biometrics";
import type {
  DtoReqTedTransfer,
} from "@core/dtos/dto-req-ted-transfer";
import { Transfer } from "@core/domain/transfer.aggregate";
import type { RepositoryTransfer } from "@infra/repository-transfer";

export class TedTransferUseCase {
  constructor(
    private readonly repository: RepositoryTransfer,
  ) {}

  async execute(
    dto: DtoReqTedTransfer,
  ): ResultPromise<Transfer, Exceptions> {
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

    const transfer = Transfer.create({
      bankIspb: dto.bankIspb,
      branch: dto.branch,
      account: dto.account,
      value: dto.value,
    });
    if (isFailure(transfer)) return transfer;

    // Repository.create() — método genérico
    return this.repository.create(transfer.value);
  }
}
```

## Hook — orquestra repository + useCase + store

```typescript
// hooks/useTransfer.ts
import { useCallback } from "react";
import { isSuccess, isFailure } from "tyforge";
import {
  useTransferStore,
} from "../stores/transfer.store";
import { useHomeStore } from "../../home/store/homeStore";
import {
  repositoryInstitution,
  tedTransferUseCase,
} from "@infrastructure/container";
import type {
  DtoReqTedTransfer,
} from "@core/dtos/dto-req-ted-transfer";

export function useTransfer() {
  const institutions = useTransferStore(
    (s) => s.filteredInstitutions,
  );
  const selectedInstitution = useTransferStore(
    (s) => s.selectedInstitution,
  );
  const isLoading = useTransferStore(
    (s) => s.isLoading,
  );
  const error = useTransferStore((s) => s.error);
  const setLoading = useTransferStore(
    (s) => s.setLoading,
  );
  const setError = useTransferStore(
    (s) => s.setError,
  );
  const filterInstitutions = useTransferStore(
    (s) => s.filterInstitutions,
  );
  const setSelectedInstitution = useTransferStore(
    (s) => s.setSelectedInstitution,
  );
  const refreshBalance = useHomeStore(
    (s) => s.findBalance,
  );

  // Hook chama método genérico do Repository
  const loadInstitutions = useCallback(async () => {
    setLoading(true);
    setError(null);

    const result =
      await repositoryInstitution.findAll();

    if (isFailure(result)) {
      setError(result.error.detail);
    }

    setLoading(false);
  }, []);

  // Hook chama UseCase (lógica de negócio)
  const transfer = useCallback(
    async (
      dto: DtoReqTedTransfer,
    ): Promise<boolean> => {
      setLoading(true);
      setError(null);

      const result =
        await tedTransferUseCase.execute(dto);

      setLoading(false);

      if (isFailure(result)) {
        setError(result.error.detail);
        return false;
      }

      void refreshBalance();
      return true;
    },
    [],
  );

  return {
    institutions,
    selectedInstitution,
    isLoading,
    error,
    loadInstitutions,
    transfer,
    filterInstitutions,
    setSelectedInstitution,
  };
}
```

## Fluxo completo

```
UI chama hook.loadInstitutions()
  │
  ▼
Hook chama repository.findAll()  ← genérico
  │
  ▼
Repository:
  1. Verifica store (cache de primitivos)
  2. Se vazio, busca na API
  3. Mapper converte primitivos → Aggregate
  4. toPersistence → guarda primitivos na store
  5. Retorna Paginated<Aggregate>
  │
  ▼
Hook recebe Result<Paginated<Institution>>
  │ UI usa institution.name.getValue()
  ▼
UI renderiza
```

```
UI chama hook.transfer(dto)
  │
  ▼
Hook chama useCase.execute(dto)
  │
  ▼
UseCase:
  1. Verifica biometria
  2. Transfer.create(typeFields)
  3. repository.create(transfer)  ← genérico
  │
  ▼
Repository:
  1. Mapper.toPersistence → primitivos
  2. Chama API
  3. Mapper.toDomain → Aggregate
  │
  ▼
Hook recebe Result
  │ Atualiza store (loading, error)
  │ Chama refreshBalance()
  ▼
UI re-renderiza
```

## Erros comuns

### Store com Aggregates

```typescript
// ❌ — Aggregates na store
interface ITransferState {
  institutions: Institution[];
}

// ✅ — primitivos na store
interface ITransferState {
  institutions: TInstitutionJson[];
}
// Aggregate criado pelo Repository via Mapper
```

### Store fazendo trabalho do Repository

```typescript
// ❌ — store busca e processa dados
loadInstitutions: async () => {
  const result = await graphqlService.doQuery(...);
  set({ institutions: result.value.map(...) });
}

// ✅ — store só recebe dados prontos
setInstitutions: (items) => set({ institutions: items }),
```

### Store com lógica de negócio

```typescript
// ❌
transfer: async (input) => {
  const bioAvailable = await biometrics.isAvailable();
  const cleanDoc = removeMask(get().recipientDoc);
  if (result.status === 200) { ... }
  useHomeStore.getState().findBalance();
}

// ✅ — tudo vai no UseCase e Hook
```

### Repository com métodos de negócio

```typescript
// ❌ — métodos específicos no Repository
class RepositoryTransfer {
  async tedTransfer(input) { ... }
  async loadBanks() { ... }
  async walletSearch(value, type) { ... }
}

// ✅ — Repository genérico, UseCase específico
class RepositoryTransfer
  extends RepositoryWrite<Transfer> {
  // create() — genérico, do contrato RepositoryWrite
}
class TedTransferUseCase {
  execute(dto) { // específico de negócio
    return this.repository.create(transfer);
  }
}
```

### assign() direto no Repository

```typescript
// ❌ — assign() direto
const items = all(
  raw.map((b) => Institution.assign(b)),
);

// ✅ — Mapper converte
const items = this.mapper.toDomainMany(raw);
```

## Separação de responsabilidades

| Camada | O que faz | Métodos |
|--------|----------|---------|
| **Store** | Cache primitivos + estado UI | `setXxx`, `filterXxx`, `reset` |
| **Repository** | Acesso a dados (API/cache), genérico | `findAll`, `findById`, `create`, `update`, `delete` |
| **Mapper** | Converte Aggregate ↔ primitivos | `toDomain`, `toDomainMany`, `toPersistence` |
| **UseCase** | Regras de negócio, específico | `tedTransfer`, `changePassword` |
| **Hook** | Orquestração UI | Conecta store + repository + useCase |
| **Domain** | Aggregates com TypeFields | Criados pelo Mapper via `assign()` |

## Onde fica cada dado

| Dado | Onde | Formato | Por quê |
|------|------|---------|---------|
| Valor do input | `useState` da tela | `string` | Efêmero |
| Lista de instituições | Store | `TInstitutionJson[]` | Cache compartilhado |
| Instituição selecionada | Store | `TInstitutionJson` | Persiste entre steps |
| Resultado | Store | `ITransferResultModel` | Cache para confirmação |
| Loading/error | Store | `boolean` / `string` | Estado de UI |
| Token de auth | Store + SecureStore | `string` | Persiste entre sessões |
| Aggregate | Retorno do Repository | `Institution` | Sob demanda, não cacheado |

## Checklist

### Models
- [ ] Compatíveis reusam `TJson` do Aggregate
- [ ] Incompatíveis em `models/` com `I` + `Model`
- [ ] Apenas primitivos, campos `readonly`

### Store
- [ ] Prefixo `I`: `ITransferState`, `ITransferActions`
- [ ] Primitivos plain (não Aggregates)
- [ ] Error é `string | null`
- [ ] Sem chamadas a repository/API
- [ ] Sem validação de TypeFields
- [ ] Sem biometria/segurança
- [ ] Sem `getState()` de outras stores
- [ ] Sem magic numbers
- [ ] Sem helpers manuais
- [ ] `reset()` restaura `initialState`

### Repository
- [ ] Extends `RepositoryRead`/`RepositoryWrite`/`RepositoryCrud`
- [ ] Métodos genéricos apenas (zero de negócio)
- [ ] Sempre usa Mapper (nunca `assign()` direto)
- [ ] Cacheia primitivos via store
- [ ] Retorna Aggregates

### Hook
- [ ] Orquestra repository + useCase + store
- [ ] Chama métodos genéricos do repository
- [ ] Chama UseCase para lógica de negócio
- [ ] Selectors individuais
- [ ] `useCallback` em async actions

### UseCase
- [ ] Recebe DtoReq (não primitivos)
- [ ] Chama métodos genéricos do repository
- [ ] Contém regras de negócio
- [ ] Retorna `ResultPromise`
- [ ] Sem dependência de React/Zustand

## Revisão obrigatória da codebase

Após ler este prompt, revise TODAS as stores do projeto:

1. Listar: `find src/ -name "*.store.ts" -o -name "*Store.ts"`
2. Para cada store:
   - [ ] Substituir Aggregates por primitivos (`TJson` ou `IXxxModel`)
   - [ ] Mover chamadas a repository/API para hooks
   - [ ] Mover lógica de negócio para UseCases
   - [ ] Remover acoplamento com outras stores
   - [ ] Remover helpers manuais
   - [ ] Error como `string | null`
3. Para cada repository:
   - [ ] Extends `RepositoryRead`/`RepositoryWrite`/`RepositoryCrud`
   - [ ] Métodos genéricos (mover específicos para UseCase)
   - [ ] Usa Mapper (nunca `assign()` direto)
4. Criar Mappers, UseCases e hooks que não existem
5. Rodar `npm run typecheck` após cada correção
