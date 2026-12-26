---
title: Sistema de Tipos
sidebar_position: 2
---

import MermaidDiagram from '@site/src/components/MermaidDiagram';

# Sistema de Tipos

O TyForge utiliza o sistema de tipos do TypeScript para inferir automaticamente os tipos de entrada (JSON) e saída (instâncias de TypeField) a partir da definição do schema. Nenhuma anotação manual de tipos é necessária — tudo é derivado em tempo de compilação.

## Pipeline de inferência

<MermaidDiagram chart={`
sequenceDiagram
  participant J as JSON Input
  participant I as InferJson#lt;T#gt;
  participant C as SchemaBuilder.compile()
  participant V as Validação
  participant P as InferProps#lt;T#gt;

  J->>I: Dados brutos tipados
  I->>C: Schema + JSON tipado
  C->>V: Validador compilado
  V->>P: Props com instâncias TypeField
`} />

O fluxo funciona assim:

1. O desenvolvedor define um **schema** usando TypeFields e configurações.
2. `InferJson<T>` infere o tipo dos **dados de entrada** (primitivos JSON).
3. `SchemaBuilder.compile()` gera um validador otimizado.
4. A validação transforma os dados de entrada em `InferProps<T>` — um objeto com **instâncias de TypeField**.

## Interfaces principais

As interfaces desta seção ficam em `packages/tyforge/src/schema/schema-types.ts`. O pacote `tyforge` exporta `ISchema`, `IFieldConfig`, `SchemaEntry`, `InferJson` e `InferProps`.

### IValueObjectStatic

Interface que representa um TypeField com método estático `create`. É a base para a inferência de tipos primitivos e instâncias. O genérico em `create` permite aceitar `unknown` quando informado explicitamente.

```typescript
interface IValueObjectStatic<TPrimitive, TInstance extends TypeField<TPrimitive>> {
  create<T = TPrimitive>(value: T, fieldPath?: string): Result<TInstance, Exceptions>;
}
```

### IEntityStatic

Interface análoga para entidades que implementam o método `create`.

```typescript
interface IEntityStatic<TInstance extends Entity<IEntityProps, unknown>> {
  create(value: unknown, fieldPath?: string): Result<TInstance, Exceptions>;
}
```

### ICreatableStatic

Interface genérica para qualquer classe com `create` estático e `assign` opcional, como um ValueObject composto.

```typescript
interface ICreatableStatic<TInstance = unknown> {
  create(value: unknown, fieldPath?: string): Result<TInstance, Exceptions>;
  assign?(value: unknown, fieldPath?: string): Result<TInstance, Exceptions>;
}
```

### IFieldConfig

Configuração de um campo individual no schema. Define o tipo, obrigatoriedade, suporte a arrays e mapas, exposição, níveis de validação e metadados.

```typescript
interface IFieldConfigBase {
  type:
    | IValueObjectStatic<unknown, TypeField<unknown>>
    | IEntityStatic<Entity<IEntityProps, unknown>>
    | ICreatableStatic
    | ISchema;
  required?: boolean;   // default: true
  expose?: TExposeLevel;
  label?: string;
  description?: string;
  validate?: {
    create?: TValidationLevel;
    assign?: TValidationLevel;
  };
}

interface IFieldConfigSingle extends IFieldConfigBase {
  isArray?: false;
  isMap?: never;
  keyType?: never;
}

interface IFieldConfigArray extends IFieldConfigBase {
  isArray: true;
  isMap?: never;
  keyType?: never;
}

interface IFieldConfigMap extends IFieldConfigBase {
  isMap: true;
  keyType?: IValueObjectStatic<unknown, TypeField<unknown>>;
  isArray?: never;
}

type IFieldConfig = IFieldConfigSingle | IFieldConfigArray | IFieldConfigMap;
```

`isArray` e `isMap` são mutuamente exclusivos, e `keyType` só existe junto com `isMap: true`.

| Propriedade | Tipo | Descrição |
|-------------|------|-----------|
| `type` | `IValueObjectStatic \| IEntityStatic \| ICreatableStatic \| ISchema` | O TypeField, Entity, classe com `create` ou objeto inline que valida o campo |
| `required` | `boolean?` | Se `false`, o campo é opcional no JSON de entrada. Padrão: `true` |
| `isArray` | `boolean?` | Se `true`, o valor esperado é um array de itens do `type`. Padrão: `false` |
| `isMap` | `boolean?` | Se `true`, o valor esperado é um objeto com chaves livres e valores do `type` |
| `keyType` | `IValueObjectStatic?` | TypeField que valida cada chave do mapa. Padrão: `FMapKey` |
| `expose` | `TExposeLevel?` | Controle de visibilidade: `"public"`, `"private"` ou `"redacted"`. Padrão: `"public"` |
| `validate` | `object?` | Nível de validação do campo em `create` e em `assign`: `"full"`, `"type"` ou `"none"`. Sem ele, valem os níveis do `TypeField` |
| `label` | `string?` | Rótulo legível para o campo. É só metadado: a validação não o usa |
| `description` | `string?` | Descrição detalhada do campo |

### ISchema

Representa um objeto aninhado dentro do schema, permitindo composição de estruturas complexas sem criar TypeFields dedicados.

```typescript
interface ISchema {
  [key: string]: SchemaEntry;
}

type SchemaEntry = IFieldConfig | ISchema | [IFieldConfig];
```

A forma `[config]` é aceita na execução como atalho para `isArray: true`, mas a inferência não a cobre: o campo vira `never` em `InferJson` e `InferProps`. Para ter os tipos, use `isArray: true`.

## Inferência de tipos

### InferPrimitive

Extrai o tipo primitivo (para JSON) a partir do `type` do campo:

- Se for um `IValueObjectStatic<TP, ...>`, extrai `TP` (ex.: `FString` -> `string`, `FInt` -> `string | number`). Nos tipos que não são string, o `string` aparece porque o `toJSON()` do TypeField retorna `TPrimitive | string`. Em runtime a validação continua a mesma: `FInt.create("5")` falha.
- Se for um `IEntityStatic`, extrai o tipo JSON da Entity.
- Se for um `ICreatableStatic`, usa o retorno do `toJSON()` da instância; sem `toJSON()`, retorna `unknown`.
- Se for um `ISchema`, aplica recursão via `InferJson`.

```typescript
type InferPrimitive<T> =
  T extends IValueObjectStatic<infer TP, TypeField<infer TP>>
    ? TP
    : T extends IEntityStatic<Entity<IEntityProps, infer TJson>>
      ? TJson
      : T extends ICreatableStatic<infer TI>
        ? TI extends { toJSON(): infer TJ }
          ? TJ
          : unknown
        : T extends ISchema
          ? InferJson<T>
          : never;
```

### InferInstance

Extrai o tipo da instância (para props) a partir do `type` do campo:

- Se for um `IValueObjectStatic<..., TI>`, extrai `TI` (ex.: `FString` -> instância de `FString`).
- Se for um `IEntityStatic<TE>`, extrai `TE` (a instância da Entity).
- Se for um `ICreatableStatic<TI>`, extrai `TI`.
- Se for um `ISchema`, aplica recursão via `InferProps`.

```typescript
type InferInstance<T> =
  T extends IValueObjectStatic<unknown, infer TI>
    ? TI
    : T extends IEntityStatic<infer TE>
      ? TE
      : T extends ICreatableStatic<infer TI>
        ? TI
        : T extends ISchema
          ? InferProps<T>
          : never;
```

### InferJson

Mapeia o schema inteiro para o tipo de JSON de entrada. Campos com `required: false` se tornam opcionais (`?`). Campos com `isArray: true` se tornam arrays, e campos com `isMap: true` se tornam `Record<string, ...>`.

```typescript
type InferJson<TSchema extends ISchema> = {
  // campos opcionais (required: false)
  [K in keyof TSchema as TSchema[K] extends { required: false }
    ? K : never]?: /* InferPrimitive, InferPrimitive[] ou Record<string, InferPrimitive> */;
} & {
  // campos obrigatórios
  [K in keyof TSchema as TSchema[K] extends { required: false }
    ? never : K]: /* InferPrimitive, InferPrimitive[] ou Record<string, InferPrimitive> */;
};
```

### InferProps

Análogo ao `InferJson`, porém mapeia para instâncias de TypeField em vez de primitivos.

```typescript
type InferProps<TSchema extends ISchema> = {
  // campos opcionais
  [K in keyof TSchema as TSchema[K] extends { required: false }
    ? K : never]?: /* InferInstance, InferInstance[] ou Record<string, InferInstance> */;
} & {
  // campos obrigatórios
  [K in keyof TSchema as TSchema[K] extends { required: false }
    ? never : K]: /* InferInstance, InferInstance[] ou Record<string, InferInstance> */;
};
```

## Exemplo completo

O exemplo abaixo demonstra como a definição de um schema flui pelo sistema de tipos:

```typescript
import { FString, FEmail, FInt, SchemaBuilder, isSuccess } from "tyforge";
import type { ISchema } from "tyforge";

// 1. Definição do schema
const schema = {
  name:  { type: FString, required: true },
  email: { type: FEmail, required: true },
  age:   { type: FInt, required: false },
} satisfies ISchema;

// 2. Tipos inferidos automaticamente:
//
// InferJson<typeof schema>
// => { name: string; email: string; age?: string | number }
//
// InferProps<typeof schema>
// => { name: FString; email: FEmail; age?: FInt }

// 3. Compilação e uso
const validator = SchemaBuilder.compile(schema);

// O TypeScript garante que 'data' corresponde a InferJson
const result = validator.create({
  name: "Maria Silva",
  email: "maria@navegar.com",
  // age é opcional — pode ser omitido
});

if (isSuccess(result)) {
  // result.value é tipado como InferProps
  const props = result.value;
  props.name;   // tipo: FString
  props.email;  // tipo: FEmail
  props.age;    // tipo: FInt | undefined
}
```

### Schema com objetos aninhados

Objetos inline permitem compor estruturas complexas diretamente no schema:

```typescript
import { FId, FString } from "tyforge";
import type { ISchema } from "tyforge";

const orderSchema = {
  id:      { type: FId, required: true },
  address: {
    street: { type: FString, required: true },
    city:   { type: FString, required: true },
  },
  items: {
    type: FString,
    required: true,
    isArray: true,
  },
} satisfies ISchema;

// InferJson<typeof orderSchema>
// => {
//   id: string;
//   address: { street: string; city: string };
//   items: string[];
// }
```

A inferência funciona recursivamente — objetos aninhados geram tipos aninhados tanto no JSON de entrada quanto nos props de saída.
