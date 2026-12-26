# Atualização TyForge

## Versões para atualizar

Antes de instalar, consultar as versões mais recentes:

```bash
npm view tyforge version
npm view @tyforge/http version
npm view @tyforge/graphql version
npm view @tyforge/websocket version
npm view @tyforge/guard version
```

Instalar com as versões retornadas (substituir X.Y.Z pelas versões reais):

```bash
npm install tyforge@X.Y.Z @tyforge/http@X.Y.Z @tyforge/graphql@X.Y.Z @tyforge/websocket@X.Y.Z
npm install -D @tyforge/guard@X.Y.Z
```

O TyForge segue o modelo de ranges: manter o `^` que o npm grava no `package.json` e commitar o `package-lock.json`, que garante a reprodutibilidade. Pinar a versão exata (sem `^`, `~`, `*`) só em projetos com `pinning.strict: true` no `tyforge.config.json`.

---

## Padrões obrigatórios após atualização

### 1. Aggregates — padrão correto

Aggregates são a raiz do domínio. Só eles têm Repository. Entities e ValueObjects vivem dentro de Aggregates.

```typescript
import {
  Aggregate, SchemaBuilder,
  FString, FEmail, FId,
  isFailure, ok,
} from "tyforge";
import type {
  ISchema, InferProps, InferJson,
  Result, Exceptions,
} from "tyforge";

const userSchema = {
  id: { type: FId, required: false },
  name: { type: FString },
  email: { type: FEmail },
} satisfies ISchema;

type TUserProps = InferProps<typeof userSchema>;
type TUserJson = InferJson<typeof userSchema>;

const userValidator = SchemaBuilder.compile(userSchema);

class User extends Aggregate<TUserProps, TUserJson>
  implements TUserProps {
  readonly id: FId | undefined;
  readonly name: FString;
  readonly email: FEmail;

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
  }

  static create(data: {
    name: FString;
    email: FEmail;
  }): Result<User, Exceptions> {
    return ok(new User({
      id: FId.generate(),
      ...data,
    }));
  }

  static assign<T = TUserJson>(
    data: T,
  ): Result<User, Exceptions> {
    const result = userValidator.assign(data);
    if (isFailure(result)) return result;
    return ok(new User(result.value));
  }
}
```

**Regras:**
- Schema com `satisfies ISchema`, tipos inferidos com `InferProps`/`InferJson`
- Constructor `private`, `_classInfo` definido
- `implements TProps` com campos `readonly` (sem getters)
- `create()` recebe TypeFields, aplica regras de negócio
- `assign()` usa `validator.assign()` para hidratação; o genérico `<T = TUserJson>` aceita também um valor `unknown`, como a resposta de uma API
- Subclasse DEVE re-declarar `readonly id` (permite atribuição no constructor)
- Sem override manual de `toJSON()` (base faz deep unwrap)

### 2. FIdSeq — IDs sequenciais

Para entities com auto-increment do banco, usar `FIdSeq` em vez de `FId`:

```typescript
const schema = {
  id: { type: FIdSeq, required: false },
  // ...
} satisfies ISchema;

type TProductProps = InferProps<typeof schema>;
type TProductJson = InferJson<typeof schema>;

class Product extends Aggregate<TProductProps, TProductJson>
  implements TProductProps {
  readonly id: FIdSeq | undefined;

  protected readonly _classInfo = {
    name: "Product",
    version: "1.0.0",
    description: "Product",
  };

  private constructor(props: TProductProps) {
    super();
    this.id = props.id;
  }
  // ...
}
```

`TEntityId` (`FId | FIdSeq`) é aceito em todos os Repositories.

### 3. Repository — genérico com Mapper

Repository extends `RepositoryRead`/`RepositoryWrite`/`RepositoryCrud`. Métodos genéricos apenas. Sempre usa Mapper.

```typescript
interface IUserDataSource {
  findById(id: TEntityId): Promise<TUserJson | null>;
  create(data: TUserJson): Promise<void>;
}

class RepositoryUser extends RepositoryCrud<User> {
  private readonly mapper = new MapperUser();

  constructor(private readonly dataSource: IUserDataSource) {
    super();
  }

  async findById(
    id: TEntityId,
  ): ResultPromise<User | null, Exceptions> {
    const raw = await this.dataSource.findById(id);
    if (!raw) return ok(null);
    return this.mapper.toDomain(raw);
  }

  async create(entity: User): ResultPromise<User, Exceptions> {
    const data = this.mapper.toPersistence(entity);
    if (isFailure(data)) return data;
    await this.dataSource.create(data.value);
    return ok(entity);
  }

  // ... demais métodos abstratos de RepositoryCrud
}
```

**Regras:**
- Nunca `assign()` direto no Repository — sempre via Mapper
- Nunca métodos de negócio (`tedTransfer`, `loadBanks`) — usar UseCase
- Nunca `SchemaBuilder` direto — Aggregate.assign() valida internamente

### 4. Respostas de API — validar via Aggregate

Nunca fazer `as` cast em respostas de API. Criar Aggregate/ValueObject com schema e usar `assign()`:

```typescript
// ❌ ERRADO
const data = response.value.data as TUser;

// ✅ CORRETO — Aggregate valida internamente
const user = User.assign(response.value.data);
if (isFailure(user)) { /* erro tipado */ }
```

Por padrão, `assign()` confere só o tipo de cada campo (nível `"type"`). Para validar também formato e limites, usar `create()` do validator ou `TypeField.configure({ assign: "full" })`.

### 5. FPassword — validação de força

`FPassword` valida complexidade e detecta padrões previsíveis:

```typescript
import { FPassword } from "tyforge";
import type { IPasswordStrength } from "tyforge";

// Indicador de força (UI)
const strength: IPasswordStrength =
  FPassword.getStrength(inputValue);

// Detecção de padrões previsíveis
const weak: boolean = FPassword.isWeak(inputValue);

// create() já rejeita senhas fracas automaticamente
const result = FPassword.create(inputValue);
```

Remover validações manuais de senha se existirem.

### 6. Novos TypeFields disponíveis

```typescript
import {
  FBankAccountType, OBankAccountType,
  FBoletoBarcode,
  FZipCode,
  FPhoneNumber,
  FTransactionPassword,
} from "tyforge";
```

| TypeField | Validação |
|-----------|-----------|
| `FBankAccountType` | Enum: checking, savings, salary, payment |
| `FBoletoBarcode` | 44 dígitos, check digit mod 11 |
| `FZipCode` | Locale-aware: BR 8 dígitos, US 5/9 |
| `FPhoneNumber` | Locale-aware: BR 10-11, US 10 |
| `FTransactionPassword` | 4-8 dígitos, rejeita sequenciais e repetidos |

---

## Revisão obrigatória após atualização

1. Buscar anti-patterns no projeto:
   - `toJSON(config, "redacted")` ou `toJSON(config, "private")` → `serialize("redacted", config)` ou `serialize("private", config)` (desde a 0.4.0, `toJSON()` não recebe parâmetros e é sempre público)
   - `Object.defineProperty` em entities → remover, re-declarar `readonly id`
   - `as` casts em respostas de API → substituir por `Aggregate.assign()`
   - Validações manuais de senha → substituir por `FPassword`
   - `typeof`/`isRecord`/`deepProp` → substituir por Aggregate.assign()
   - Métodos de negócio em Repository → mover para UseCase
   - `assign()` direto em Repository → usar Mapper
2. Rodar `npm run typecheck`
3. Rodar testes
4. Verificar que o app compila e funciona
