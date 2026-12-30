---
title: Catálogo
sidebar_position: 8
---

# Catálogo de TypeFields

O catálogo é um JSON com todos os TypeFields: nome, categoria, tipo primitivo, limites, valores do enum e descrições. Ele é gerado a partir dos arquivos `*.typefield.ts`, sem lista mantida à mão. Serve para ferramentas, geradores de código e assistentes de IA que precisam saber quais campos existem.

## Catálogo do TyForge

O JSON com os TypeFields do TyForge é gerado no build e vem no pacote:

```typescript
import catalog from "tyforge/type-fields/catalog.json" with { type: "json" };

const email = catalog.typeFields.find((field) => field.name === "FEmail");
email?.category; // "identity"
```

## Catálogo do projeto

O comando `tyforge-catalog` junta os TypeFields do TyForge com os do seu projeto. Na raiz do projeto:

```bash
npx tyforge-catalog
# tyforge-catalog: 82 TypeFields from tyforge and 2 from the project written to type-fields.catalog.json
```

| Opção | Padrão | Descrição |
|-------|--------|-----------|
| `--root <pasta>` | `src` | Pasta onde procurar os arquivos `*.typefield.ts`, com subpastas |
| `--out <arquivo>` | `type-fields.catalog.json` | Arquivo gerado. As pastas que faltarem são criadas |
| `--tsconfig <arquivo>` | `tsconfig.json` | Configuração usada para resolver os imports e os `paths` |
| `--own-only` | desligado | Inclui só os TypeFields do projeto |

Rode o comando no build ou no CI para manter o arquivo atualizado. A saída é ordenada e não tem data, então só muda quando um TypeField muda.

### Requisito: compilador do TypeScript

O comando lê o código com a API do compilador do TypeScript, que não é instalada junto com o TyForge:

| Versão no projeto | O que instalar |
|-------------------|----------------|
| TypeScript 5 ou 6 | Nada: o comando usa o `typescript` do projeto |
| TypeScript 7 ou mais novo | `npm install -D @typescript/typescript6`, porque o `typescript` 7 não traz mais essa API |

## Formato

```json
{
  "typeFields": [
    {
      "name": "FSortOrder",
      "source": "tyforge",
      "category": "pagination",
      "primitiveType": "string",
      "config": {
        "jsonSchemaType": "string",
        "serializeAsString": false,
        "minLength": 3,
        "maxLength": 4
      },
      "enum": {
        "name": "OSortOrder",
        "values": { "ASC": "asc", "DESC": "desc" }
      },
      "description": "Sort direction for pagination results. Values: asc, desc.",
      "shortDescription": "Sort order"
    }
  ],
  "abstractTypeFields": []
}
```

| Campo | Descrição |
|-------|-----------|
| `name` | Nome da classe |
| `source` | `"tyforge"` ou `"project"` |
| `category` | Nome da pasta onde está o arquivo |
| `primitiveType` | Tipo devolvido por `getValue()`, como `string`, `number`, `Date` ou `{ [x: string]: unknown; }` |
| `config` | O `config` do TypeField, com os limites. O `validateEnum` sai daqui e vira o campo `enum` |
| `enum` | Só em TypeFields de enum: nome do objeto `O` e os pares chave e valor |
| `description` | Texto de `getDescription()` |
| `shortDescription` | Texto de `getShortDescription()` |

`abstractTypeFields` lista as classes abstratas feitas para estender, como `FIdentifier`, `FDate` e `FCodeName`. Nelas, `config`, `description` e `shortDescription` só aparecem quando a própria classe os define.

Os limites do `config` são os da classe base `TypeField`. Regras extras do `validateRules()`, como dígitos verificadores, formatos e regras por região, não entram no catálogo.

## O que o comando exige dos seus TypeFields

O código é lido, nunca executado. Por isso, `config`, `getDescription()` e `getShortDescription()` precisam ter valores fixos:

- literais, textos somados com `+` e constantes (`const` ou `static readonly`), inclusive importadas;
- objetos `as const` e constantes de `Number`, como `Number.MAX_SAFE_INTEGER`;
- valores herdados de outra classe, como `FCurrency`, que herda o `config` de `FMoney`.

Um valor que depende da instância ou da execução não pode ser lido. Nesse caso, o comando lista todos os problemas com arquivo e linha, termina com código 1 e não grava o arquivo:

```text
tyforge-catalog: src/type-fields/order-status.typefield.ts:31: FOrderStatus.getDescription() must return a fixed value
```

Só entram classes exportadas de arquivos `*.typefield.ts`.
