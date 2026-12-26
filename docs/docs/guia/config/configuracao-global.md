---
title: Configuração Global
sidebar_position: 1
---

# Configuração Global

O TyForge suporta configuração global via arquivo `tyforge.config.json` na raiz do projeto. Ela guarda os níveis de validação, a política de versões do pre-commit e as regras do linter. O arquivo é opcional.

O framework core **não** lê esse arquivo sozinho: para aplicar os níveis de validação em tempo de execução, use [`TypeField.configure()`](#método-typefieldconfigure).

## Estrutura do arquivo

```json
{
  "schema": {
    "validate": {
      "create": "full",
      "assign": "type"
    }
  },
  "pinning": {
    "strict": false
  },
  "publish": {
    "releaseBranch": "main"
  },
  "lint": {
    "root": "src",
    "strict": true,
    "rules": {
      "no-any": "error",
      "no-cast": "error",
      "no-magic-http-status": "warning"
    }
  }
}
```

## Seção `schema`

### `schema.validate.create`

Nível de validação do modo `create`. O modo `create` é usado para validar dados de entrada novos (ex: input de formulários, APIs).

### `schema.validate.assign`

Nível de validação do modo `assign`. O modo `assign` é usado para hidratar dados já persistidos (ex: registros do banco de dados).

### Níveis de validação (`TValidationLevel`)

| Nível | Descrição |
|-------|-----------|
| `"full"` | Validação completa: tipo + faixa/comprimento + enum + regras do TypeField. Padrão para `create` |
| `"type"` | Verificação de tipo, sem faixa nem comprimento. Alguns TypeFields mantêm a checagem de formato (ex.: `FUrlOrigin` continua exigindo HTTPS) e os de enum continuam aceitando só os valores do enum. Padrão para `assign` |
| `"none"` | Só a verificação de tipo do `validateType()`, sem nenhuma regra. Um número em um `FString` ainda é rejeitado |

A separação entre `create` e `assign` existe porque:

- **create** recebe dados de fontes externas não confiáveis (usuário, API) — validação completa é necessária
- **assign** recebe dados já validados anteriormente e persistidos no banco — verificação de tipo é suficiente para garantir integridade sem custo de validação completa

## Seção `pinning`

`pinning.strict` (padrão: `false`) reativa a pinagem exata de versões nas verificações de pre-commit. Consulte [Versionamento](/guia/contribuindo/versionamento#modo-estrito-opt-in).

## Seção `publish`

`publish.releaseBranch` (padrão: `"main"`) define a branch em que o `CheckPublishReady` roda. Nas outras, a verificação é pulada.

## API de configuração

A API fica no subpath `tyforge/config` (Node.js only):

```typescript
import { TyForgeConfig, loadTyForgeConfig } from "tyforge/config";
```

### `TyForgeConfig.load(configPath?)`

Carrega `tyforge.config.json` via `fs.readFileSync` + `JSON.parse`. Usada pelo CLI do linter (`tyforge-guard`) e pelas verificações de pre-commit. **Não** é chamada pelo framework core (TypeFields, SchemaBuilder, etc).

Retorna `Result<IResolvedTyForgeConfig, Exceptions>` (Result pattern) — erros de carregamento são representados como `err()` em vez de exceções.

Sem `configPath`, o resultado é cacheado em singleton — a primeira chamada faz a leitura, chamadas subsequentes retornam o cache. Com `configPath`, o arquivo é lido a cada chamada.

| Cenário | Comportamento |
|---------|--------------|
| Arquivo encontrado e válido | Carrega, valida, cacheia |
| Arquivo não encontrado | Retorna defaults silenciosamente |
| JSON com erro de sintaxe | Retorna defaults silenciosamente |
| JSON que não é um objeto | Retorna `err()` |
| Valor inválido em `schema.validate`, `pinning.strict` ou `publish.releaseBranch` | Retorna `err()` |
| Arquivo maior que 1 MB | Retorna `err()` |
| Path com traversal, null bytes, URL remota ou nome fora da whitelist | Rejeitado por segurança — retorna defaults |

**Nota:** as funções `loadTyForgeConfig(configPath?)`, `getTyForgeConfig()` e `clearConfigCache()` continuam disponíveis como exports retrocompatíveis, delegando internamente para os métodos estáticos de `TyForgeConfig`. `loadTyForgeConfig()` retorna o config direto, sem `Result`: nos cenários de `err()`, ela devolve os defaults.

### `TyForgeConfig.get()`

Retorna o config cacheado sincronamente. Retorna `null` se `TyForgeConfig.load()` ainda não foi chamado.

### `TyForgeConfig.clearCache()`

Limpa o cache. Útil em testes.

### Segurança do carregamento

O path do config é validado antes da leitura:

- Rejeita **null bytes** (`\0`)
- Rejeita **URLs remotas** (`https://`, `ftp://`)
- Rejeita **path traversal** (`../`)
- Aceita **apenas** arquivos `.json`
- Aceita **apenas** filenames na whitelist: `tyforge.config.json`, `tyforge-lint.config.json`
- Exige que o arquivo exista (`fs.realpathSync`). Um **symlink** é seguido, mesmo que aponte para outra pasta

### Valores padrão

Se o arquivo `tyforge.config.json` não existir:

```json
{
  "schema": {
    "validate": {
      "create": "full",
      "assign": "type"
    }
  },
  "pinning": {
    "strict": false
  },
  "publish": {
    "releaseBranch": "main"
  }
}
```

## TypeField.createLevel e TypeField.assignLevel

A classe base `TypeField` expõe propriedades estáticas públicas com valores padrão hardcoded:

```typescript
abstract class TypeField<TPrimitive, TFormatted> {
  static createLevel: TValidationLevel = "full";
  static assignLevel: TValidationLevel = "type";
  static localeDisplay: TLocaleDisplay = "us";
  static localeRegion: TLocaleRegion = "us";
  static localeData: TLocaleData = "us";
  // ...
}
```

Essas propriedades são usadas internamente pelos TypeFields concretos ao chamar `validateRules()` nos métodos `create()` e `assign()`.

**Importante:** a classe `TypeField` **não** importa `TyForgeConfig` nem lê o arquivo `tyforge.config.json`. Os níveis de validação são definidos com valores padrão hardcoded e podem ser alterados programaticamente via `TypeField.configure()`.

## Método `TypeField.configure()`

Permite alterar níveis de validação e locales em tempo de execução:

```typescript
static configure(options: {
  create?: TValidationLevel;
  assign?: TValidationLevel;
  localeDisplay?: TLocaleDisplay;
  localeRegion?: TLocaleRegion;
  localeData?: TLocaleData;
}): void;
```

Exemplo de uso no bootstrap da aplicação:

```typescript
import { TypeField } from "tyforge";

// Mantém só a verificação de tipo no assign para maximizar performance
TypeField.configure({ create: "full", assign: "none" });

// Configura locale brasileiro (exibição + regras de validação + dados)
TypeField.configure({ localeDisplay: "br", localeRegion: "br", localeData: "br" });
```

- `localeDisplay` — controla formatação de exibição (`formatted()`, `formatNumber()`). Valores: `"us"` | `"br"`
- `localeRegion` — controla regras de validação de negócio. Valores: `"us"` | `"br"`
- `localeData` — controla formatação para API/persistência (`formatted("data")`). Valores: `"us"` | `"br"`

A integração entre o arquivo `tyforge.config.json` e o `TypeField.configure()` fica a cargo do projeto consumidor. O CLI do linter (`tyforge-guard`) lê o arquivo de configuração, mas o framework core não faz isso automaticamente. Para aplicar os níveis do arquivo no bootstrap:

```typescript
import { TypeField } from "tyforge";
import { loadTyForgeConfig } from "tyforge/config";

const { create, assign } = loadTyForgeConfig().schema.validate;
TypeField.configure({ create, assign });
```

## Seção `lint`

A seção `lint` dentro do `tyforge.config.json` configura o linter (`@tyforge/guard`).

A ordem de prioridade para configuração do linter:

1. Flag `--config <path>` na linha de comando
2. Seção `lint` dentro de `tyforge.config.json` na raiz do projeto
3. Valores padrão

O arquivo passado em `--config` precisa se chamar `tyforge.config.json` ou `tyforge-lint.config.json` e ter as regras dentro da chave `lint`. Com outro nome, ele é ignorado e valem os padrões.

Para detalhes completos sobre a configuração do linter, consulte a [documentação do Linter](/contribuindo/lint).

## Interface ITyForgeConfig

```typescript
interface ITyForgeConfig {
  schema?: {
    validate?: {
      create?: TValidationLevel;
      assign?: TValidationLevel;
    };
  };
  pinning?: {
    strict?: boolean;
  };
  publish?: {
    releaseBranch?: string;
  };
  lint?: ILintConfigSection;
}

interface ILintConfigSection {
  root?: string;
  strict?: boolean;
  exclude?: string[];
  rules?: Record<string, TRuleSeverity>; // "error" | "warning" | "off"
}
```

`TyForgeConfig.load()` retorna um `IResolvedTyForgeConfig`: a mesma estrutura, com `schema`, `pinning` e `publish` já preenchidos com os valores padrão.

## Exemplo de uso

Os exemplos abaixo supõem que o projeto aplica os níveis do arquivo com `TypeField.configure()`, como mostrado acima.

### Projeto com validação relaxada no assign

```json
{
  "schema": {
    "validate": {
      "create": "full",
      "assign": "none"
    }
  }
}
```

Neste cenário, dados vindos do banco de dados passam só pela verificação de tipo no `assign`, sem nenhuma regra, maximizando a performance em cenários de leitura intensiva.

### Projeto em desenvolvimento com validação completa

```json
{
  "schema": {
    "validate": {
      "create": "full",
      "assign": "full"
    }
  }
}
```

Neste cenário, tanto `create` quanto `assign` validam completamente, útil para detectar inconsistências nos dados persistidos durante o desenvolvimento.
