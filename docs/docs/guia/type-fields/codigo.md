---
title: Nomes de código
sidebar_position: 7
---

# Type Fields — Nomes de código

Type Fields para nomes que viram código: classes, atributos, métodos e chaves de enum. São úteis em geradores de código, modelagem e ferramentas de scaffold.

## Resumo

| Classe | Formato | Uso típico | Exemplo | Arquivo |
|--------|---------|------------|---------|---------|
| `FCodeNamePascalCase` | PascalCase | Classe, tipo, interface | `UserProfile` | `code-name-pascal-case.typefield.ts` |
| `FCodeNameCamelCase` | camelCase | Atributo, método, variável | `userName` | `code-name-camel-case.typefield.ts` |
| `FCodeNameUpperSnakeCase` | UPPER_SNAKE_CASE | Chave de enum, constante | `CREDIT_CARD` | `code-name-upper-snake-case.typefield.ts` |

Os três estendem a classe abstrata `FCodeName`, aceitam de 1 a 255 caracteres e recusam [palavras reservadas](#palavras-reservadas).

```typescript
import {
  FCodeNameCamelCase, FCodeNamePascalCase, FCodeNameUpperSnakeCase,
} from "tyforge";

const className = FCodeNamePascalCase.createOrThrow("UserProfile");
className.getValue(); // "UserProfile"

FCodeNameCamelCase.create("userName").success; // true
FCodeNameCamelCase.create("return").success; // false: palavra reservada
FCodeNameUpperSnakeCase.create("CREDIT_CARD").success; // true
```

## Formatos

Só letras ASCII e dígitos são aceitos: acentos, espaços no meio, `$` e hífen são recusados. O `_` vale só no UPPER_SNAKE_CASE. Espaços nas pontas são removidos antes da validação.

| Classe | Regra | Aceita | Recusa |
|--------|-------|--------|--------|
| `FCodeNamePascalCase` | Começa com letra maiúscula | `User`, `FId`, `HTTPServer`, `Sha256` | `user`, `User_Profile`, `2User` |
| `FCodeNameCamelCase` | Começa com letra minúscula | `user`, `userId`, `parseJSON`, `line2` | `User`, `user_name`, `2lines` |
| `FCodeNameUpperSnakeCase` | Letras maiúsculas e dígitos, separados por um `_` | `ACTIVE`, `HTTP_2`, `CREDIT_CARD` | `Active`, `_ACTIVE`, `ACTIVE_`, `CREDIT__CARD` |

Siglas em maiúsculas são aceitas no PascalCase e no camelCase. Por isso, `USER` também passa como PascalCase.

## Palavras reservadas

São recusadas as palavras que o JavaScript e o TypeScript reservam em módulos, como `class`, `return`, `delete`, `static` e `await`. Também são recusados `eval` e `arguments`, que o modo estrito não deixa declarar, e `constructor`, que uma classe não aceita como nome de atributo.

A comparação diferencia maiúsculas de minúsculas, como a linguagem:

```typescript
FCodeNameCamelCase.create("delete").success; // false
FCodeNameUpperSnakeCase.create("DELETE").success; // true: chave de enum válida
FCodeNamePascalCase.create("Class").success; // true: nome de classe válido
```

`FCodeNameCamelCase` recusa `delete` mesmo como nome de método, embora a linguagem permita. Um único campo atende atributos, métodos e variáveis, e em variáveis a palavra é inválida.

## Níveis de validação

O formato e as palavras reservadas são verificados no nível `"full"`, o padrão do `create()`. No nível `"type"`, o padrão do `assign()`, só o tipo é verificado. Veja [Níveis de validação](/guia/type-fields/visao-geral#níveis-de-validação-createlevel--assignlevel).
