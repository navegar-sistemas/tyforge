# Atualização TyForge

## Versões para atualizar

Antes de instalar, consultar as versões mais recentes:

```bash
npm view tyforge version
npm view @tyforge/http version
npm view @tyforge/graphql version
npm view @tyforge/websocket version
```

Instalar com as versões retornadas (substituir X.Y.Z pelas versões reais):

```bash
npm install tyforge@X.Y.Z @tyforge/http@X.Y.Z @tyforge/graphql@X.Y.Z @tyforge/websocket@X.Y.Z
```

Verificar que as versões no `package.json` ficaram pinadas (sem `^`, `~`, `*`). Se o npm adicionou `^`, remover manualmente.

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

  static assign(
    data: TUserJson,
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
- `assign()` usa `validator.assign()` para hidratação
- Subclasse DEVE re-declarar `readonly id` (permite atribuição no constructor)
- Sem override manual de `toJSON()` (base faz deep unwrap)

### 2. FIdSeq — IDs sequenciais

Para entities com auto-increment do banco, usar `FIdSeq` em vez de `FId`:

```typescript
const schema = {
  id: { type: FIdSeq, required: false },
  // ...
} satisfies ISchema;

class Product extends Aggregate<TProps, TJson>
  implements TProps {
  readonly id: FIdSeq | undefined;
  // ...
}
```

`TEntityId` (`FId | FIdSeq`) é aceito em todos os Repositories.

### 3. Repository — genérico com Mapper

Repository extends `RepositoryRead`/`RepositoryWrite`/`RepositoryCrud`. Métodos genéricos apenas. Sempre usa Mapper.

```typescript
class RepositoryUser extends RepositoryCrud<User> {
  private readonly mapper = new MapperUser();

  async findById(id) {
    const raw = await this.dataSource.findById(id);
    if (!raw) return ok(null);
    return this.mapper.toDomain(raw);
  }

  async create(entity) {
    const data = this.mapper.toPersistence(entity);
    if (isFailure(data)) return data;
    await this.dataSource.create(data.value);
    return ok(entity);
  }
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
| `FTransactionPassword` | 4-8 dígitos, rejeita sequenciais |

---

## Revisão obrigatória após atualização

1. Buscar anti-patterns no projeto:
   - `Object.defineProperty` em entities → remover, re-declarar `readonly id`
   - `as` casts em respostas de API → substituir por `Aggregate.assign()`
   - Validações manuais de senha → substituir por `FPassword`
   - `typeof`/`isRecord`/`deepProp` → substituir por Aggregate.assign()
   - Métodos de negócio em Repository → mover para UseCase
   - `assign()` direto em Repository → usar Mapper
2. Rodar `npm run typecheck`
3. Rodar testes
4. Verificar que o app compila e funciona
