---
title: Linter
sidebar_position: 5
---

# Linter (`tyforge-guard`)

O TyForge inclui um linter de padrões, publicado como `@tyforge/guard` e com código em `packages/guard`, que verifica código TypeScript contra as convenções do projeto. A maioria das regras opera por análise de texto linha-a-linha, garantindo execução rápida. Regras que exigem análise semântica mais profunda utilizam a infraestrutura AST baseada na TypeScript Compiler API.

## Instalação

```bash
npm install --save-dev @tyforge/guard typescript
```

As regras AST usam a API do compilador, que o `typescript` 7 não traz mais. Em projetos com TypeScript 7 ou mais novo, instale também `@typescript/typescript6`:

```bash
npm install --save-dev @typescript/typescript6
```

O executável se chama `tyforge-guard`. O pacote é só uma CLI: as classes descritas abaixo são internas e não são exportadas.

## Arquitetura

O linter é composto por componentes principais divididos em duas camadas: análise textual e análise AST.

### RuleRegistry

Gerencia o registro e ativação de regras. Cada regra pode ter sua severidade sobrescrita via configuração (`"error"`, `"warning"`, `"off"`). Regras desligadas (`"off"`) são removidas do pipeline de verificação.

```typescript
const registry = new RuleRegistry();
registry.registerAll(RuleRegistry.createDefault());
registry.applyConfig({ "no-any": "error", "no-cast": "warning" });
```

Métodos estáticos utilitários:
- `RuleRegistry.createDefault()` — retorna array com as regras textuais padrão instanciadas
- `RuleRegistry.getDefaultRuleNames()` — retorna nomes das regras textuais padrão
- `RuleRegistry.getDefaultRuleCount()` — retorna quantidade de regras textuais padrão

As regras AST não passam pelo `RuleRegistry`: são registradas no `Linter` com `registerAstRules()`.

### DisableCommentParser

Analisa comentários de desativação no código-fonte. Suporta duas diretivas:

- `tyforge-guard-disable-next-line [regras]` — desativa regras na próxima linha
- `tyforge-guard-disable-line [regras]` — desativa regras na mesma linha

As regras são separadas por espaço. Se nenhuma for especificada, todas são desativadas para aquela linha. As diretivas valem só para as regras textuais; as regras AST as ignoram.

**Nota:** o uso de diretivas de desativação é proibido pelas convenções do projeto. Se o linter acusar uma violação, corrija o código.

### Linter

Classe principal que executa a verificação. Para cada arquivo:

1. Lê o conteúdo e divide em linhas
2. Analisa comentários de desativação via `DisableCommentParser`
3. Executa cada regra textual ativa em cada linha
4. No modo `--fix`, aplica correções automáticas das regras fixáveis

Depois de percorrer os arquivos, executa as regras AST sobre todos eles e retorna todas as violações.

### IReporter / TextReporter / JsonReporter

Interface e implementações de saída:

| Reporter | Descrição |
|----------|-----------|
| `TextReporter` | Saída legível para terminal com cores, agrupamento por arquivo e total por regra |
| `JsonReporter` | Saída JSON para integração com CI/CD |

### Rule (classe base — regras textuais)

Cada regra textual estende a classe abstrata `Rule`:

```typescript
interface IRuleViolation {
  rule: string;
  severity: "error" | "warning";
  message: string;
  filePath: string;
  line: number;
}

abstract class Rule {
  constructor(
    readonly name: string,
    readonly description: string,
    readonly severity: "error" | "warning" = "error",
    readonly fixable: boolean = false,
  ) {}

  abstract check(line: string, lineNumber: number, filePath: string): IRuleViolation | null;
  fix?(line: string): string;
}
```

Métodos utilitários disponibilizados pela classe base:

- `isTestFile(filePath)` — identifica arquivos de teste (`__tests__`, `.test.ts`, `.spec.ts`)
- `stripLiterals(line)` — remove strings literais, template literals e regex da linha para evitar falsos positivos
- `violation(line, filePath, message?)` — cria um `IRuleViolation` com os dados da regra

### AstRule e AstAnalyzer (infraestrutura AST)

Regras que exigem análise semântica (ex: verificar hierarquia de classes, assinaturas de métodos, visibilidade de construtores) estendem `AstRule` em vez de `Rule`. O `AstAnalyzer` utiliza a TypeScript Compiler API para criar um `Program` a partir do `tsconfig.json` mais próximo do primeiro arquivo, com acesso à árvore sintática e ao `TypeChecker`. Isso permite inspecionar nós como `ClassDeclaration`, `ConstructorDeclaration` e `MethodDeclaration` e seguir a herança entre arquivos.

```typescript
import type * as ts from "typescript";

interface IAstRuleContext {
  sourceFile: ts.SourceFile;
  checker: ts.TypeChecker;
  filePath: string;
}

abstract class AstRule {
  constructor(
    readonly name: string,
    readonly description: string,
    readonly severity: "error" | "warning" = "error",
  ) {}

  abstract check(context: IAstRuleContext): IRuleViolation[];
}
```

O `AstAnalyzer` coordena a execução das `AstRule` registradas, criando o `Program` uma única vez e entregando o contexto de cada arquivo a todas as regras AST.

## Regras disponíveis

As regras ficam em `packages/guard/src/rules/`, nas pastas `typescript/`, `convention/`, `architecture/` e `dsl/`.

| Regra | Severidade padrão | Fixável | Descrição |
|-------|-------------------|---------|-----------|
| `no-any` | error | Não | Proíbe uso de `any` em código de produção |
| `no-cast` | error | Não | Proíbe `as` para cast e angle bracket assertion (exceto `as const`) |
| `no-non-null` | error | Não | Proíbe `!` (non-null assertion) |
| `no-ts-ignore` | error | Não | Proíbe `@ts-ignore` e `@ts-expect-error` |
| `no-export-default` | error | Sim | Proíbe `export default` — usar named exports. Corrige `export default class`, `function` e `const`; as demais formas são só reportadas |
| `no-to-json-lowercase` | error | Sim | Proíbe `toJson()` — usar `toJSON()` (capital JSON) |
| `no-new-type-field` | error | Não | Proíbe instanciar TypeFields com `new` — usar `create()` ou `createOrThrow()` |
| `no-magic-http-status` | warning | Não | Proíbe números mágicos de HTTP status — usar `OHttpStatus` |
| `no-declare` | error | Não | Proíbe `declare` em classes — usar `readonly` + constructor |
| `no-satisfies-without-prefix` | error | Não | Proíbe `satisfies` sem prefixo `I` — usar `satisfies ISchema`, não `satisfies Schema` |
| `no-console` | error | Não | Proíbe `console.log`, `warn`, `error`, `debug` e `info` — usar `Result` ou `ILogger` |
| `no-numeric-separator` | error | Não | Proíbe separadores numéricos — usar `30000`, não `30_000` |
| `no-prettier-ignore` | error | Não | Proíbe `prettier-ignore` e `eslint-disable` |
| `max-line-length` | warning | Não | Limita a linha a 80 colunas (exceto imports, exports, URLs em comentários, strings e regex isoladas) |
| `no-throw-in-domain` | error | Não | Proíbe `throw` em `domain-models/`, `domain/` e `type-fields/` — retornar `Result`. Arquivos `.typefield.ts` e `.base.ts` são isentos |
| `no-direct-domain-instantiation` | error | Não | Proíbe `new Entity()`, `new Aggregate()`, `new ValueObject()` e `new DomainEvent()` — usar `create()` |
| `no-invalid-factory-signature` | error | Não | Valida assinaturas `create(raw, fieldPath)` e `assign(raw, fieldPath)` em TypeFields e em ValueObjects que tenham os dois métodos. Entities, Aggregates, DTOs e eventos são isentos (regra AST) |
| `no-public-constructor-domain` | error | Não | Valida que construtores de domain models e TypeFields são `private` ou `protected`, e que, na própria classe, `new` só ocorre dentro de `create`/`assign` (regra AST) |

No modo `strict` (padrão), erros e warnings causam falha no exit code. No modo não-strict, apenas violações com severidade `error` causam falha — warnings são reportados mas não impedem o sucesso.

A regra `no-throw-in-domain` não verifica UseCases, onde `throw` é permitido como flexibilização registrada em [ADR](/guia/flexibilizacoes). Esse controle fica na revisão de código.

As duas últimas regras (`no-invalid-factory-signature` e `no-public-constructor-domain`) utilizam a infraestrutura AST descrita acima, analisando a árvore sintática do TypeScript em vez de texto linha-a-linha. Elas sempre rodam como `error`: a configuração `rules` ainda não altera nem desliga regras AST.

## Comandos CLI

Neste monorepo, use `npm run guard` na raiz, que executa o linter em cada pacote e exige o build. Para passar flags: `npm run guard -- --format json`. Executado direto na raiz, o `npx tyforge-guard` não encontra arquivos, porque não existe `src/` lá.

### Verificação padrão (todos os arquivos)

```bash
npx tyforge-guard
```

Busca todos os arquivos `.ts` no diretório raiz configurado (padrão: `src`).

### Verificação de arquivos staged

```bash
npx tyforge-guard --staged
```

Verifica apenas arquivos `.ts` que estão no staging area do Git (Added, Copied, Modified), dentro do diretório atual. As opções `root` e `exclude` não se aplicam a esse modo.

### Auto-correção

```bash
npx tyforge-guard --fix
```

Aplica correções automáticas nas regras fixáveis (`no-export-default`, `no-to-json-lowercase`). Violações não fixáveis continuam sendo reportadas.

### Saída JSON

```bash
npx tyforge-guard --format json
```

Gera saída em formato JSON, ideal para integração com CI/CD e ferramentas de análise.

### Diretório customizado

```bash
npx tyforge-guard --cwd ./packages/api
```

Altera o diretório de trabalho antes de executar o linter.

### Caminhos específicos

```bash
npx tyforge-guard src/tools src/result/result.ts
```

Verifica apenas os caminhos especificados, que precisam estar dentro de `root`. Diretórios são processados recursivamente.

Passe os caminhos **antes** das flags. O primeiro argumento depois de uma flag é lido como valor dela: `npx tyforge-guard --fix src/tools` ignora o caminho e corrige o diretório inteiro. O correto é `npx tyforge-guard src/tools --fix`.

### Inicialização

```bash
npx tyforge-guard --init
```

Assistente interativo, que exige um terminal (TTY) e um repositório git. Pergunta sobre o hook de pre-commit, o diretório raiz e o modo strict, mostra o que vai fazer e, depois da confirmação, cria o `tyforge-guard.config.json` com todas as regras textuais em `"error"`. O hook instalado executa `npx tyforge-guard --staged`.

Limitação atual: a verificação ainda não lê o `tyforge-guard.config.json`. Para que a configuração tenha efeito, coloque-a na seção `lint` do `tyforge.config.json` (ver [Configuração](#configuração)).

### Atualização

```bash
npx tyforge-guard --init --update
```

Compara a configuração existente com as regras textuais da versão instalada, pergunta a severidade de cada regra nova e grava o resultado em `tyforge-guard.config.json`. As regras já configuradas são mantidas, e os hooks não são alterados.

### Desinstalação

```bash
npx tyforge-guard --uninstall
```

Remove, com confirmação para cada passo, o hook de pre-commit e o `tyforge-guard.config.json`. Também exige um terminal interativo.

Cuidado com o Husky: o arquivo `.husky/pre-commit` é apagado inteiro, inclusive outros comandos que estejam nele.

## Configuração

### Arquivo unificado (`tyforge.config.json`)

A configuração do linter fica na seção `lint` do `tyforge.config.json`, na raiz do pacote verificado:

```json
{
  "schema": {
    "validate": { "create": "full", "assign": "type" }
  },
  "lint": {
    "root": "src",
    "strict": true,
    "exclude": ["**/__tests__/**", "**/benchmark/**"],
    "rules": {
      "no-any": "error",
      "no-cast": "error",
      "no-non-null": "error",
      "no-ts-ignore": "error",
      "no-export-default": "error",
      "no-to-json-lowercase": "error",
      "no-new-type-field": "error",
      "no-magic-http-status": "warning",
      "no-declare": "error",
      "no-satisfies-without-prefix": "error",
      "no-console": "error",
      "no-throw-in-domain": "error",
      "no-direct-domain-instantiation": "error",
      "no-numeric-separator": "error",
      "no-prettier-ignore": "error",
      "max-line-length": "warning"
    }
  }
}
```

### Arquivo indicado por `--config`

```bash
npx tyforge-guard --config tyforge-lint.config.json
```

A flag aceita só arquivos chamados `tyforge.config.json` ou `tyforge-lint.config.json`, com até 1 MB e sem `..` no caminho. O formato é o mesmo: as opções ficam dentro da chave `lint`. Um caminho não aceito, um arquivo inexistente ou um JSON inválido não gera erro: o linter usa os valores padrão.

### Parâmetros de configuração

| Parâmetro | Tipo | Padrão | Descrição |
|-----------|------|--------|-----------|
| `root` | `string` | `"src"` | Diretório raiz para busca de arquivos |
| `strict` | `boolean` | `true` | Se `true`, warnings também causam falha no exit code |
| `exclude` | `string[]` | `[]` | Padrões glob para excluir arquivos da verificação |
| `rules` | `Record<string, severity>` | — | Sobrescrita de severidade por regra textual (`"error"`, `"warning"`, `"off"`). Um valor diferente desses interrompe o linter com erro |

### Prioridade de configuração

1. Flag `--config <path>` — arquivo especificado na linha de comando
2. Seção `lint` do `tyforge.config.json` no diretório atual
3. Valores padrão — se nenhuma configuração for encontrada

### Severidades

| Valor | Descrição |
|-------|-----------|
| `"error"` | Violação grave — sempre causa falha no exit code |
| `"warning"` | Aviso — causa falha apenas no modo strict |
| `"off"` | Regra desativada — não é verificada |

## Gerenciadores de hooks

O comando `--init` detecta o gerenciador de hooks do projeto e o marca como recomendado; a escolha final é sua:

| Gerenciador | Detecção |
|-------------|----------|
| **Husky** | Diretório `.husky/` presente |
| **Lefthook** | Arquivo `lefthook.yml` ou `lefthook.yaml` presente |
| **Nativo** | `.git/hooks/pre-commit` já existe ou nenhum gerenciador foi detectado — usa `.git/hooks/pre-commit`. Um hook existente é substituído, com cópia em `pre-commit.tyforge-backup` |

## Integração com CI

```yaml
# GitHub Actions
- name: Lint TypeScript patterns
  run: npx tyforge-guard --format json
```

```yaml
# GitLab CI
lint:
  script:
    - npx tyforge-guard
```

O linter retorna exit code `0` em sucesso e `1` se houver violações que configuram falha (conforme modo strict/não-strict). Se não houver arquivo `.ts` para verificar, o exit code é `0`.
