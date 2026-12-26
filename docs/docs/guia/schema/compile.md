---
title: Compilação e Modos
sidebar_position: 2
---

# Compilação e Modos

O método `SchemaBuilder.compile()` é a forma de usar o SchemaBuilder. Ele retorna um objeto `ICompiledSchema<T>` com três métodos de validação e analisa o schema uma única vez, na primeira chamada.

## ICompiledSchema

```typescript
interface ICompiledSchema<TSchema extends ISchema> {
  create<T = InferJson<TSchema>>(data: T, path?: string): Result<InferProps<TSchema>, Exceptions>;
  assign<T = InferJson<TSchema>>(data: T, path?: string): Result<InferProps<TSchema>, Exceptions>;
  batchCreate(
    items: unknown[],
    options?: IBatchCreateOptions,
  ): IBatchCreateResult<TSchema> | Promise<IBatchCreateResult<TSchema>>;
}
```

O genérico `T` permite passar dados `unknown` (ex.: o body de uma requisição) sem cast. Para o `batchCreate()`, consulte [batchCreate](/guia/schema/batch-create).

### `create(data, path?)`

Modo de **validação completa**. Todos os campos marcados como `required: true` (ou sem `required`, pois o padrão é `true`) devem estar presentes nos dados de entrada. Cada campo é validado pelo método `create()` do TypeField correspondente. Se o nível de validação do campo não for `"full"`, é usado o `assign()`.

Use este modo ao **criar novas entidades ou objetos de valor** a partir de dados externos.

### `assign(data, path?)`

Modo de **hidratação**. Também exige todos os campos obrigatórios, mas utiliza o método `assign()` do TypeField quando disponível. Por padrão, o `assign()` confere só o tipo — por exemplo, aceita um ID já existente sem validar de novo o formato.

Use este modo ao **reconstruir objetos já validados**, como registros lidos do banco de dados.

## Exemplo Comparativo

```typescript
import { SchemaBuilder, FString, FEmail, FId, isSuccess } from 'tyforge';
import type { ISchema } from 'tyforge';

const userSchema = {
  id: { type: FId, required: true },
  name: { type: FString, required: true },
  email: { type: FEmail, required: true },
} satisfies ISchema;

const validator = SchemaBuilder.compile(userSchema);

// create — validação completa, ideal para criação
const novoUsuario = validator.create({
  id: crypto.randomUUID(),
  name: 'Maria Silva',
  email: 'maria@email.com',
});

// assign — hidratação, ideal para dados vindos do banco
const usuarioDoBanco = validator.assign({
  id: idExistente,
  name: 'Maria Santos',
  email: 'maria.santos@email.com',
});
```

## Performance: Compilação Interna

Na primeira chamada do validador, o TyForge converte cada campo do schema em uma estrutura interna `ICompiledField`:

```typescript
interface ICompiledField {
  key: string;          // nome do campo
  path: string;         // caminho completo (ex: 'user.address.city')
  required: boolean;    // se o campo é obrigatório
  kind: EFieldKind;     // tipo de processamento
  creatable: Creatable | null;    // referência ao TypeField (se aplicável)
  keyCreatable: Creatable | null; // valida as chaves (só em mapas)
  nestedValidator: ICompiledValidator | null; // validador aninhado (se aplicável)
  assignValidateLevel: TValidationLevel; // nível usado no assign()
  createValidateLevel: TValidationLevel; // nível usado no create()
}
```

O enum `EFieldKind` determina o tipo de processamento de cada campo:

| EFieldKind | Descrição |
|---|---|
| `Creatable` | Campo simples com TypeField (ex: `FString`, `FEmail`) |
| `NestedSchema` | Objeto aninhado — recursa para sub-schema |
| `ArrayCreatable` | Array de TypeFields (ex: `FString[]`) |
| `ArrayNestedSchema` | Array de objetos aninhados |
| `MapCreatable` | Mapa de TypeFields (`isMap: true`) |
| `MapNestedSchema` | Mapa de objetos aninhados |

Essa pré-análise elimina verificações de tipo (`typeof creatable.create === 'function'`) em cada execução, tornando a validação mais rápida em cenários de uso repetido.

## Relatório de Erros

Ambos os métodos retornam `Result<InferProps<TSchema>, Exceptions>`. O erro inclui o **field path** completo, permitindo localizar exatamente qual campo falhou:

```typescript
import { SchemaBuilder, FString, FEmail, isFailure } from 'tyforge';
import type { ISchema } from 'tyforge';

const schema = {
  user: {
    name: { type: FString, required: true },
    email: { type: FEmail, required: true },
  },
} satisfies ISchema;

const validator = SchemaBuilder.compile(schema);
const result = validator.create({ user: { name: 'Ana', email: 'inválido' } });

if (isFailure(result)) {
  // result.error é uma ExceptionValidation com field 'user.email'
  console.log(result.error);
}
```

Para campos ausentes obrigatórios, o erro é `"Required field missing."` com o path do campo. Para arrays, o path inclui o índice (ex: `tags[2]`).

## Objetos Aninhados

O SchemaBuilder suporta objetos aninhados de forma transparente. Basta definir um objeto inline no schema — sem necessidade do wrapper `{ type: ... }`:

```typescript
import { SchemaBuilder, FString } from 'tyforge';
import type { ISchema } from 'tyforge';

const schema = {
  user: {
    name: { type: FString, required: true },
    address: {
      street: { type: FString, required: true },
      city: { type: FString, required: true },
    },
  },
} satisfies ISchema;

const validator = SchemaBuilder.compile(schema);
const result = validator.create({
  user: {
    name: 'Carlos',
    address: {
      street: 'Rua das Flores, 123',
      city: 'São Paulo',
    },
  },
});
```

Objetos aninhados inline são sempre **obrigatórios**. Para um objeto opcional, use o wrapper: `{ type: { ... }, required: false }`. O field path é composto automaticamente: `user.address.street`.

## Arrays

Há duas sintaxes para definir campos do tipo array:

### Sintaxe com `isArray`

```typescript
import { FString, FInt } from 'tyforge';
import type { ISchema } from 'tyforge';

const schema = {
  tags: { type: FString, required: true, isArray: true },
  scores: { type: FInt, required: false, isArray: true },
} satisfies ISchema;
```

### Sintaxe com colchetes

```typescript
import { FString, FInt } from 'tyforge';
import type { ISchema } from 'tyforge';

const schema = {
  tags: [{ type: FString, required: true }],
  scores: [{ type: FInt, required: false }],
} satisfies ISchema;
```

Ambas validam da mesma forma em tempo de execução. Prefira `isArray: true`: com colchetes, `InferJson` e `InferProps` não inferem o tipo do campo (o resultado é `never`). Na entrada JSON, o campo deve ser um array. Cada item do array é validado individualmente, e o erro inclui o índice:

```typescript
const validator = SchemaBuilder.compile(schema);
const result = validator.create({ tags: ['node', '', 'tyforge'], scores: [10, 20] });

// Se 'tags[1]' for inválido (string vazia), o erro terá path 'tags[1]'
```

### Arrays de Objetos Aninhados

Também é possível definir arrays de objetos complexos:

```typescript
import { SchemaBuilder, FString, FInt } from 'tyforge';
import type { ISchema } from 'tyforge';

const schema = {
  itens: {
    type: {
      produto: { type: FString, required: true },
      quantidade: { type: FInt, required: true },
    },
    required: true,
    isArray: true,
  },
} satisfies ISchema;

const validator = SchemaBuilder.compile(schema);
const result = validator.create({
  itens: [
    { produto: 'Notebook', quantidade: 2 },
    { produto: 'Mouse', quantidade: 5 },
  ],
});
```

O erro aponta para o item que falhou: se faltar a quantidade do segundo item, o path é `itens[1].quantidade`.

## Mapas

Use `isMap: true` para objetos com chaves livres. O `type` valida cada valor, que pode ser um TypeField, um domain model ou um objeto aninhado:

```typescript
import { SchemaBuilder, FString } from 'tyforge';
import type { ISchema } from 'tyforge';

const schema = {
  usuarios: {
    type: {
      nome: { type: FString },
      segredo: { type: FString, expose: 'redacted' },
    },
    isMap: true,
  },
} satisfies ISchema;

const validator = SchemaBuilder.compile(schema);
const result = validator.create({
  usuarios: {
    ana: { nome: 'Ana', segredo: 'abc' },
    bia: { nome: 'Bia', segredo: 'def' },
  },
});
```

O erro inclui a chave: `usuarios.bia.nome`. Caracteres de controle da chave aparecem escapados (`\u000a`), e uma chave com mais de 64 caracteres é cortada. O `expose` declarado dentro do objeto vale para cada valor do mapa, e as chaves são mantidas. As chaves `__proto__`, `constructor` e `prototype` são descartadas.

### Validação das chaves

Por padrão, cada chave é validada como [`FMapKey`](/guia/type-fields/string#fmapkey): de 1 a 255 caracteres, sem espaços nas pontas e sem caracteres de controle. Para exigir outro formato, informe o `keyType`:

```typescript
import { SchemaBuilder, FEmail, FInt } from 'tyforge';
import type { ISchema } from 'tyforge';

const schema = {
  pontos: { type: FInt, isMap: true, keyType: FEmail },
} satisfies ISchema;

const validator = SchemaBuilder.compile(schema);
const result = validator.create({ pontos: { ana: 10 } });

// 'ana' não é um e-mail: o erro terá path 'pontos.key(ana)'
```

As regras da chave seguem o mesmo nível de validação do campo: completas no `create()` e, por padrão, só o tipo no `assign()`. Um `keyType` que não é um TypeField lança erro na primeira chamada de `create()` ou `assign()`, quando o schema é compilado.
