# Padrão Entity/Aggregate — TyForge

## Regra de ouro

**Entity NÃO valida primitivos.** Quem valida primitivos é o **DtoReq** (via SchemaBuilder). A Entity recebe TypeFields já validados e aplica apenas **regras de negócio**.

```
Primitivos (request) → DtoReq valida → TypeFields → Entity recebe
```

## Anatomia de uma Entity

### 1. Schema + tipos inferidos

Nunca declarar types manualmente. Sempre inferir do schema:

```typescript
import {
  SchemaBuilder, FIdSeq, FString, FMoney, FDateISODate,
} from "tyforge";
import type { ISchema, InferProps, InferJson } from "tyforge";

const extractItemSchema = {
  id: { type: FIdSeq, required: false },
  date: { type: FDateISODate },
  description: { type: FString },
  value: { type: FMoney },
  type: { type: FString },
  nsu: { type: FString, required: false },
  transactionId: { type: FString, required: false },
} satisfies ISchema;

type TExtractItemProps = InferProps<typeof extractItemSchema>;
type TExtractItemJson = InferJson<typeof extractItemSchema>;

const extractItemValidator =
  SchemaBuilder.compile(extractItemSchema);
```

### 2. Entity com `implements TProps`

Campos são `readonly` declarados diretamente na classe — sem `private props` bag, sem getters:

```typescript
import {
  Entity, SchemaBuilder,
  FIdSeq, FString, FMoney, FDateISODate,
  isFailure, ok, err,
} from "tyforge";
import type {
  ISchema, InferProps, InferJson,
  Result, Exceptions,
} from "tyforge";

class ExtractItem extends Entity<
  TExtractItemProps,
  TExtractItemJson
> implements TExtractItemProps {
  readonly id: FIdSeq | undefined;
  readonly date: FDateISODate;
  readonly description: FString;
  readonly value: FMoney;
  readonly type: FString;
  readonly nsu: FString | undefined;
  readonly transactionId: FString | undefined;

  protected readonly _classInfo = {
    name: "ExtractItem",
    version: "1.0.0",
    description: "Extract item",
  };

  private constructor(props: TExtractItemProps) {
    super();
    this.id = props.id;
    this.date = props.date;
    this.description = props.description;
    this.value = props.value;
    this.type = props.type;
    this.nsu = props.nsu;
    this.transactionId = props.transactionId;
  }

  static create(data: {
    date: FDateISODate;
    description: FString;
    value: FMoney;
    type: FString;
    nsu?: FString;
    transactionId?: FString;
  }): Result<ExtractItem, Exceptions> {
    // Regras de NEGÓCIO — não validação de tipo
    // (TypeFields já garantem tipo e formato)

    return ok(new ExtractItem({
      ...data,
    }));
  }

  static assign(
    data: TExtractItemJson,
  ): Result<ExtractItem, Exceptions> {
    const result = extractItemValidator.assign(data);
    if (isFailure(result)) return result;
    return ok(new ExtractItem(result.value));
  }
}
```

### 3. DtoReq valida os primitivos

O DtoReq é quem recebe primitivos da request/API e os converte em TypeFields:

```typescript
import {
  Dto, SchemaBuilder,
  FString, FMoney, FDateISODate, FIdSeq,
  isFailure, ok, err,
} from "tyforge";
import type {
  ISchema, InferProps, InferJson,
  Result, Exceptions,
} from "tyforge";

const dtoSchema = {
  id: { type: FIdSeq },
  date: { type: FDateISODate },
  description: { type: FString },
  value: { type: FMoney },
  type: { type: FString },
  nsu: { type: FString, required: false },
  transactionId: { type: FString, required: false },
} satisfies ISchema;

type TDtoProps = InferProps<typeof dtoSchema>;
type TDtoJson = InferJson<typeof dtoSchema>;

const dtoValidator = SchemaBuilder.compile(dtoSchema);

class DtoReqExtractItem extends Dto<TDtoProps, TDtoJson> {
  readonly id: FIdSeq;
  readonly date: FDateISODate;
  readonly description: FString;
  readonly value: FMoney;
  readonly type: FString;
  readonly nsu: FString | undefined;
  readonly transactionId: FString | undefined;

  protected readonly _classInfo = {
    name: "DtoReqExtractItem",
    version: "1.0.0",
    description: "Extract item request",
  };

  private constructor(props: TDtoProps) {
    super();
    this.id = props.id;
    this.date = props.date;
    this.description = props.description;
    this.value = props.value;
    this.type = props.type;
    this.nsu = props.nsu;
    this.transactionId = props.transactionId;
  }

  static create(
    data: Record<string, unknown>,
  ): Result<DtoReqExtractItem, Exceptions> {
    const result = dtoValidator.create(data);
    if (isFailure(result)) return err(result.error);
    return ok(new DtoReqExtractItem(result.value));
  }
}
```

### 4. Uso — DTO valida, Entity recebe

```typescript
// API retorna primitivos
const apiResponse = {
  id: 42,
  date: "2026-04-05",
  description: "PIX recebido",
  value: 15990,
  type: "credit",
  nsu: "NSU123",
};

// DtoReq valida primitivos → TypeFields
const dto = DtoReqExtractItem.create(apiResponse);
if (isFailure(dto)) {
  // erro de validação (tipo, formato, etc.)
  return;
}

// Entity recebe TypeFields já validados
const item = ExtractItem.create({
  date: dto.value.date,
  description: dto.value.description,
  value: dto.value.value,
  type: dto.value.type,
  nsu: dto.value.nsu,
  transactionId: dto.value.transactionId,
});

// Hidratação do banco (assign, sem regras de negócio)
const fromDb = ExtractItem.assign(dbRow);
```

## Erros comuns

### Validar primitivos dentro da Entity

```typescript
// ❌ ERRADO — Entity validando primitivos manualmente
static create(props: { id: string; date: string }) {
  if (!props.id || !props.id.trim()) {
    return err(ExceptionValidation.create(...));
  }
  if (!props.date || !props.date.trim()) {
    return err(ExceptionValidation.create(...));
  }
  const idResult = FIdSeq.assign(Number(props.id));
  // ...
}

// ✅ CORRETO — Entity recebe TypeFields prontos
static create(data: { date: FDateISODate; value: FMoney }) {
  // Só regras de negócio aqui
  return ok(new ExtractItem({ ...data }));
}
```

### Tipos manuais em vez de inferidos

```typescript
// ❌ ERRADO — tipos declarados manualmente
interface ExtractItemProps {
  id: string;
  date: string;
  value: number;
}
interface ValidatedExtractItemProps extends IEntityProps {
  id: FIdSeq;
  date: string;
  value: FMoney;
}

// ✅ CORRETO — tipos inferidos do schema
const schema = {
  id: { type: FIdSeq, required: false },
  date: { type: FDateISODate },
  value: { type: FMoney },
} satisfies ISchema;

type TProps = InferProps<typeof schema>;
type TJson = InferJson<typeof schema>;
```

### Getters em vez de campos readonly

```typescript
// ❌ ERRADO — private props + getters
class ExtractItem extends Entity<...> {
  private constructor(
    private readonly props: ValidatedProps,
  ) { super(); }

  get date(): string { return this.props.date; }
  get value(): FMoney { return this.props.value; }
}

// ✅ CORRETO — implements TProps + readonly
class ExtractItem extends Entity<...>
  implements TExtractItemProps {
  readonly date: FDateISODate;
  readonly value: FMoney;

  private constructor(props: TExtractItemProps) {
    super();
    this.date = props.date;
    this.value = props.value;
  }
}
```

### Override manual de toJSON()

```typescript
// ❌ ERRADO — override manual com conversão campo a campo
override toJSON(): ExtractItemJson {
  return {
    id: this.props.id.formatted(),
    date: this.props.date,
    value: this.props.value.toDecimal(),
  };
}

// ✅ CORRETO — herda toJSON() da base
// ClassDomainModels.toJSON() faz deep unwrap automático
// de TypeFields para primitivos. Não precisa override.
const json = extractItem.toJSON();
// { id: 42, date: "2026-04-05", value: 15990, ... }
```

### Primitivos misturados com TypeFields

```typescript
// ❌ ERRADO — date e type são string plain
interface ValidatedProps extends IEntityProps {
  id: FIdSeq;
  date: string;        // primitivo plain
  description: string; // primitivo plain
  value: FMoney;
  type: string;        // primitivo plain
}

// ✅ CORRETO — tudo é TypeField
const schema = {
  id: { type: FIdSeq, required: false },
  date: { type: FDateISODate },
  description: { type: FString },
  value: { type: FMoney },
  type: { type: FString },
} satisfies ISchema;
```

### Sufixo `Entity` no nome da classe

```typescript
// ❌ ERRADO — redundante, a classe já extends Entity
class ExtractItemEntity extends Entity<...> {}

// ✅ CORRETO — nome do domínio puro
class ExtractItem extends Entity<...> {}
```

### Sem assign() para hidratação

```typescript
// ❌ ERRADO — sem assign, não consegue hidratar do banco
class ExtractItem extends Entity<...> {
  static create(props) { ... }
  // cadê o assign?
}

// ✅ CORRETO — assign usa SchemaBuilder com nível "type"
class ExtractItem extends Entity<...> {
  static assign(
    data: TExtractItemJson,
  ): Result<ExtractItem, Exceptions> {
    const result = extractItemValidator.assign(data);
    if (isFailure(result)) return result;
    return ok(new ExtractItem(result.value));
  }
}
```

### Lógica de negócio como getter

```typescript
// ❌ ERRADO — getter com lógica derivada
get isCredit(): boolean {
  return this.props.value.isPositive();
}

// ✅ CORRETO — campo derivado calculado no create()
// e passado como parte dos props
static create(data: TInput): Result<ExtractItem, Exceptions> {
  const isCredit = data.value.getValue() > 0;
  return ok(new ExtractItem({
    ...data,
    isCredit: FBoolean.createOrThrow(isCredit),
  }));
}
```

## Revisão obrigatória da codebase

Após ler este prompt, revise TODAS as entities e aggregates existentes no projeto. Para cada arquivo que contenha `extends Entity` ou `extends Aggregate`:

1. Listar todos os arquivos: `grep -rn "extends Entity\|extends Aggregate" src/ --include="*.ts" -l`
2. Para cada arquivo, verificar contra o checklist abaixo
3. Corrigir TODOS os que não seguem o padrão
4. Criar o DtoReq correspondente se não existir
5. Rodar `npm run typecheck` após cada correção

Não perguntar se o usuário quer corrigir. Corrigir diretamente. Se uma entity está errada, ela deve ser reescrita seguindo o padrão deste prompt.

## Checklist

- [ ] Schema com `satisfies ISchema`
- [ ] Tipos inferidos: `InferProps` + `InferJson`
- [ ] `SchemaBuilder.compile(schema)` para validador
- [ ] Classe `implements TProps`
- [ ] Todos os campos são TypeFields (zero primitivos plain)
- [ ] Campos `readonly` declarados na classe (sem getters)
- [ ] Constructor `private`
- [ ] `_classInfo` definido
- [ ] `create()` recebe TypeFields, não primitivos
- [ ] `create()` contém apenas regras de negócio
- [ ] `assign()` usa `validator.assign()` para hidratação
- [ ] Sem override de `toJSON()` (base faz deep unwrap)
- [ ] Sem sufixo `Entity`/`Aggregate` no nome da classe
- [ ] Campos derivados calculados no `create()`, não em getters
- [ ] Nome da classe em inglês
