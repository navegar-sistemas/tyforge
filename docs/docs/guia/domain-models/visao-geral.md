---
title: Domain Models
sidebar_position: 1
---

import MermaidDiagram from '@site/src/components/MermaidDiagram';

# Domain Models

O TyForge fornece blocos de construção para Domain-Driven Design (DDD) com suporte a serialização automática de TypeFields, comparação por identidade ou estrutura, e emissão de eventos de domínio.

## Hierarquia de classes

<MermaidDiagram chart={`
graph TD
  Class["Class<br/><i>_classInfo: name, version, description</i>"]
  CDM["ClassDomainModels&lt;TProps, TPropsJson&gt;<br/><i>toJSON(), serialize(), toPrimitives(), deepUnwrap()</i>"]
  Entity["Entity&lt;TProps, TPropsJson&gt;<br/><i>id?: TEntityId, equals por identidade</i>"]
  VO["ValueObject&lt;TProps, TPropsJson&gt;<br/><i>equals por estrutura (JSON.stringify)</i>"]
  Aggregate["Aggregate&lt;TProps, TPropsJson&gt;<br/><i>domain events</i>"]
  Dto["Dto&lt;TProps, TPropsJson&gt;<br/><i>transporte de dados genérico</i>"]
  DtoReq["DtoReq&lt;TProps, TPropsJson&gt;<br/><i>body?, headers?, query?, params?</i>"]
  DtoRes["DtoRes&lt;TProps, TPropsJson&gt;<br/><i>status, body?, headers?, query?, params?</i>"]
  DomainEvent["DomainEvent&lt;TPayload&gt;<br/><i>eventName, payload, queueName</i>"]

  Class --> CDM
  CDM --> Entity
  CDM --> VO
  Entity --> Aggregate
  VO --> Dto
  VO --> DtoReq
  VO --> DtoRes
  CDM --> DomainEvent
`} />

## Classe base: `Class`

Toda hierarquia parte de `Class`, que exige que cada subclasse defina sua identificação (`_classInfo`) e guarda os metadados da instância. Ela é interna: o pacote não a exporta, e o código da aplicação estende `Entity`, `ValueObject`, `UseCase` e as demais classes base.

```typescript
abstract class Class {
  protected abstract readonly _classInfo: TClassInfo;

  protected readonly _metadata: TClassMetadata;

  public getClassInfo(): TClassInfo;
  public getMetadata(): Readonly<TClassMetadata>;

  protected incrementRevision(): void; // para optimistic locking
  protected touch(): void;             // atualiza updatedAt
}

type TClassInfo = {
  name: string;
  version: string;
  description: string;
};

type TClassMetadata = {
  revision: number; // começa em 0
  createdAt: Date;
  updatedAt: Date;
};
```

## `ClassDomainModels<TProps, TPropsJson>`

Classe intermediária que adiciona os métodos de serialização:

### `toJSON()` e `serialize(exposeLevel, config?)`

Os dois convertem todas as propriedades da instância para seus valores primitivos. TypeFields são automaticamente desembrulhados via `getValue()`, e domain models aninhados são convertidos recursivamente. Propriedades cujo nome começa com `_` ficam de fora.

- `toJSON()` — sempre público, sem parâmetros. É o que o `JSON.stringify()` chama
- `serialize(exposeLevel, config?)` — quem chama escolhe o nível

```typescript
const json = entidade.toJSON();
// Saída pública: campos private e redacted ficam como "[REDACTED]"

const row = entidade.serialize("redacted");
// Todos os campos, para gravar no banco

// Com configuração de data
const jsonDate = entidade.serialize("public", { date: "date" });
// Campos FDate retornam o objeto Date nativo
```

O `exposeLevel` é obrigatório em `serialize()`: quem chama decide se a saída é para o usuário final (`"public"`) ou para o banco (`"redacted"`, com todos os campos). Veja [Exposição e redação de campos](#exposição-e-redação-de-campos).

**Configuração de data** (opcional):
- `{ date: "string" }` (padrão) — campos `FDate` são convertidos via `toString()` no formato da subclasse
- `{ date: "date" }` — campos `FDate` retornam o objeto `Date` nativo

### `toPrimitives<TInput, TOutput>(input, exposeLevel)`

Método estático utilitário para converter qualquer objeto com TypeFields para primitivos. O `exposeLevel`, também obrigatório, vale para os domain models aninhados:

```typescript
const primitivos = ClassDomainModels.toPrimitives<TProps, TPropsJson>(
  props,
  "redacted",
);
```

### `deepUnwrap(input, exposeLevel, config?)`

Método privado que realiza o unwrap recursivo:
1. Objetos com `getValue()` (TypeFields) — retornam o valor primitivo; um `FDate` com `config.date === "string"` retorna `toString()`
2. Domain models — delegam para o próprio `serialize()`, com o mesmo `exposeLevel` e `config`; os demais objetos com `toJSON()`, para o próprio `toJSON()`
3. Arrays — cada item é processado recursivamente
4. Objetos simples — cada campo é processado; campos `undefined` são omitidos
5. Outros valores — retornados sem modificação

O mesmo objeto pode aparecer em mais de um campo: ele é serializado em todos. Só uma referência circular (um objeto, array ou domain model que contém a si mesmo) vira `undefined`.

## Exposição e redação de campos

A serialização suporta controle de visibilidade por campo via a propriedade `expose` do schema. Isso permite redactar campos sensíveis na serialização, sem necessidade de lógica manual.

### Configuração no schema

Cada campo do schema aceita a propriedade `expose` com três níveis:

```typescript
import { FString, FEmail } from "tyforge";
import type { ISchema } from "tyforge";

const userSchema = {
  name: { type: FString, expose: "public" },
  email: { type: FEmail, expose: "private" },
  passwordHash: { type: FString, expose: "redacted" },
} satisfies ISchema;
```

### Níveis de visibilidade

| Nível | Valor numérico | Descrição |
|-------|---------------|-----------|
| `"public"` | 1 | Visível em todas as serializações |
| `"private"` | 2 | Visível apenas quando solicitado explicitamente |
| `"redacted"` | 3 | Substituído por `"[REDACTED]"` na maioria dos contextos |

A hierarquia segue a ordem: `public` < `private` < `redacted`. O valor de um campo só aparece no JSON se seu nível de visibilidade for **menor ou igual** ao nível solicitado; caso contrário, sai como `"[REDACTED]"`.

### Uso do `serialize` com exposeLevel

O método `serialize` exige o `exposeLevel` como primeiro parâmetro:

```typescript
// Serialização pública — campos private e redacted ficam como "[REDACTED]"
// Igual a entity.toJSON()
const publicJson = entity.serialize("public", { date: "string" });

// Serialização privada — campos redacted ficam como "[REDACTED]"
const privateJson = entity.serialize("private", { date: "string" });

// Serialização completa — todos os campos visíveis
const fullJson = entity.serialize("redacted", { date: "string" });
```

Não há nível padrão: em TypeScript, chamar `serialize()` sem o nível é erro de compilação.

O nível vale para a árvore inteira: domain models aninhados recebem o mesmo `exposeLevel`, e o `expose` declarado em schemas aninhados (objeto inline, `{ type: {...} }` e arrays) também é aplicado. Um nível desconhecido, possível só em JavaScript puro, vale como `"public"`.

:::warning Persistência
Para gravar no banco, use `serialize("redacted")`. Os outros níveis gravariam `"[REDACTED]"` no lugar dos campos protegidos.
:::

O `JSON.stringify()` usa sempre a saída pública, com as datas no formato de cada TypeField, esteja o domain model na raiz ou dentro de outro objeto ou array.

### Campo `_schema`

Para que a redação funcione, o domain model deve definir o campo protegido `_schema` apontando para o schema utilizado:

```typescript
class User extends Aggregate<TUserProps, TUserJson> {
  protected readonly _classInfo = { name: "User", version: "1.0.0", description: "Usuário" };
  protected readonly _schema = userSchema;
  // ...
}
```

Se `_schema` não estiver definido, `toJSON()` e `serialize()` incluem todos os campos sem redação.

### Função `getVisibilityLevel`

A função utilitária `getVisibilityLevel` converte um `TExposeLevel` para seu valor numérico:

```typescript
import { getVisibilityLevel } from "tyforge";

getVisibilityLevel("public");   // 1
getVisibilityLevel("private");  // 2
getVisibilityLevel("redacted"); // 3
```

## Próximos passos

- [Entity](/guia/domain-models/entity) — identidade e comparação por ID
- [Value Object](/guia/domain-models/value-object) — comparação estrutural
- [Aggregate](/guia/domain-models/aggregate) — domain events
- [Dto](/guia/domain-models/dto) — Data Transfer Objects com TypeFields
