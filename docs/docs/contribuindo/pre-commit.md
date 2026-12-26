---
title: Pre-commit
sidebar_position: 9
---

# Pre-commit

O sistema de pre-commit do TyForge é uma aplicação TypeScript orientada a objetos em `packages/tyforge/src/pre-commit/`. Substitui o antigo shell script por uma arquitetura extensível com classes tipadas, reporters e severidade configurável.

O hook do Husky (`.husky/pre-commit`) invoca diretamente:

```bash
cd packages/tyforge && npx tsx src/pre-commit/index.ts
```

Para rodar os mesmos checks sem fazer commit, use `npm run precommit` na raiz do monorepo.

## Arquitetura

```
packages/tyforge/src/pre-commit/
  index.ts                     # Orquestrador principal
  check.base.ts                # Classe base abstrata
  reporters/
    terminal.ts                # Reporter para terminal
  checks/
    typecheck.ts               # CheckTypecheck
    tests.ts                   # CheckTests
    format.ts                  # CheckFormat
    publish-ready.ts           # CheckPublishReady
    lint.ts                    # CheckLint
    docs-build.ts              # CheckDocsBuild
    docker-build.ts            # CheckDockerBuild
    deprecated-check.ts        # CheckDeprecated
    version-check.ts           # CheckVersions
```

O `index.ts` instancia todos os checks, separa em `blockingChecks` e `confirmableChecks`, e executa sequencialmente. Checks blocking são executados primeiro, na ordem desta página — qualquer falha interrompe o commit imediatamente com `process.exit(1)`. Checks confirmable vêm depois e exibem warnings que, em um terminal interativo, requerem confirmação do usuário.

## Classe base `Check`

Toda verificação estende a classe abstrata `Check` definida em `check.base.ts`:

```typescript
export type TCheckSeverity = "blocking" | "confirmable";

export interface ICheckResult {
  status: "pass" | "warn" | "fail";
  name: string;
  details: string[];
}

export abstract class Check {
  constructor(
    readonly name: string,
    readonly severity: TCheckSeverity,
  ) {}

  abstract run(): Promise<ICheckResult>;
}
```

### Severidade

| Severidade | Comportamento |
|------------|---------------|
| `"blocking"` | Falha impede o commit — sem possibilidade de override |
| `"confirmable"` | Warning exibido ao usuário — em terminal interativo, o commit prossegue apenas com confirmação explícita |

### Métodos auxiliares

A classe base fornece métodos compartilhados para todos os checks:

| Método | Descrição |
|--------|-----------|
| `pass(details?)` | Retorna resultado de sucesso |
| `warn(details)` | Retorna resultado de warning |
| `fail(details)` | Retorna resultado de falha |
| `extractError(e, options?)` | Extrai mensagens de erro de `execFileSync`, com controle de stream (`stdout`/`stderr`/`both`), filtro por linha e limite de linhas (padrão: 20) |
| `findFiles(patterns, excludes?)` | Busca arquivos por nome a partir do diretório atual, usando `find` com `execFileSync`. Ignora `node_modules`, `dist` e `build` por padrão |
| `findPackageJsonFiles()` | Atalho para buscar todos os `package.json` |
| `findDockerfiles()` | Atalho para buscar todos os `Dockerfile` e `Dockerfile.*` |
| `isDockerAvailable()` | Verifica se o Docker está acessível via `docker info` |
| `repoRoot()` | Retorna a raiz do monorepo: o primeiro diretório acima com um `package.json` que tenha `workspaces` |

## Checks blocking

Checks blocking impedem o commit em caso de falha. Não há opção de prosseguir.

### CheckTypecheck

Executa `npm run typecheck` na raiz (que roda `tsc --noEmit` em cada pacote) com timeout de 120 segundos. Qualquer erro de tipo impede o commit.

```typescript
execFileSync("npm", ["run", "typecheck"], {
  cwd: this.repoRoot(), stdio: "pipe", encoding: "utf-8", timeout: 120000,
});
```

### CheckTests

Executa `npm run test` na raiz com timeout de 180 segundos e `NODE_OPTIONS` vazio. Filtra linhas de erro contendo marcadores de falha para exibir um resumo conciso.

```typescript
const result = spawnSync("npm", ["run", "test"], {
  cwd: this.repoRoot(),
  encoding: "utf-8",
  timeout: 180000,
  env: { ...process.env, NODE_OPTIONS: "" },
  stdio: ["pipe", "pipe", "pipe"],
});
```

### CheckFormat

Executa `npx prettier --check 'packages/*/src/**/*.ts'` com timeout de 60 segundos. Qualquer arquivo fora do padrão impede o commit. Para corrigir, use `npm run format`.

### CheckPublishReady

Verifica se os pacotes estão prontos para publicar. Só roda na branch definida em `publish.releaseBranch` do `tyforge.config.json` (padrão: `main`); nas demais, passa sem verificar nada.

- A versão local de cada pacote não pode já estar publicada no npm
- A versão local tem que ser exatamente um incremento de patch, minor ou major sobre a publicada
- A versão local de cada pacote interno tem que satisfazer o range declarado pelos pacotes que dependem dele. Com `pinning.strict: true`, a dependência interna tem que ser a versão exata
- Se o registro npm não responder, o check falha

### CheckLint

Executa o linter (`tyforge-guard`) em cada pacote com `npm run guard` e timeout de 120 segundos. Qualquer violação (erro ou warning) impede o commit. O check usa o linter compilado: se `packages/guard/dist/index.js` não existir, ele falha e pede `npm run build`.

```typescript
execFileSync("npm", ["run", "guard", "--silent"], {
  cwd: this.repoRoot(), stdio: "pipe", encoding: "utf-8", timeout: 120000,
});
```

### CheckDocsBuild

Executa `npm run build` no diretório `docs/` com timeout de 120 segundos. Verifica que a documentação compila sem erros.

```typescript
execFileSync("npm", ["run", "build"], {
  cwd: path.join(this.repoRoot(), "docs"),
  stdio: "pipe", encoding: "utf-8", timeout: 120000,
});
```

### CheckDockerBuild

Executa `docker build` do Dockerfile da documentação com timeout de 300 segundos (5 minutos). Se o Docker não estiver disponível, o check falha e o commit é bloqueado.

```typescript
if (!this.isDockerAvailable()) {
  return this.fail([
    "Docker not available — install Docker to run pre-commit checks",
  ]);
}
execFileSync("docker", ["build", "-f", "docs/Dockerfile", "docs/", "--quiet"], {
  cwd: this.repoRoot(), stdio: "pipe", encoding: "utf-8", timeout: 300000,
});
```

### CheckDeprecated

Verifica se alguma dependência do projeto está marcada como deprecated no registro npm. Percorre os `package.json` encontrados a partir do diretório atual e consulta cada pacote via `npm view`. Como o hook roda em `packages/tyforge`, hoje só o `package.json` desse pacote é verificado.

Características:
- Usa `execFileSync` com `npm view <pkg> deprecated --json` para cada pacote
- Deduplicação por `Set` — cada pacote é verificado apenas uma vez, mesmo que apareça em múltiplos `package.json`
- Coleta dependências de todas as seções: `dependencies`, `devDependencies`, `peerDependencies`, `optionalDependencies`
- Timeout de 10 segundos por consulta individual
- Pacotes privados ou não publicados, e consultas que falham, são silenciosamente ignorados
- Com mais de 50 dependências, avisa que a verificação pode demorar

```typescript
const info = execFileSync("npm", ["view", name, "deprecated", "--json"], {
  stdio: "pipe", encoding: "utf-8", timeout: 10000,
}).trim();
```

## Checks confirmable

Checks confirmable exibem warnings e, em um terminal interativo, requerem confirmação explícita do usuário para prosseguir.

### CheckVersions

Verificação de versões e segurança. Agrupa os resultados em categorias.

Limitação atual: o check procura os arquivos a partir do diretório atual, e o hook roda em `packages/tyforge`. Lá não há `node_modules` próprio, Dockerfile nem `docs/build`, então as verificações de npm outdated, npm audit, Docker images e CSP não encontram nada. Quem cobre o `npm audit` da raiz do monorepo é o CI.

#### Pinned versions

Só roda com `pinning.strict: true` no `tyforge.config.json`. Identifica dependências de `dependencies` e `devDependencies` com ranges (`^`, `~`, `>=`, `<`, `*`) em vez de versões pinadas. Exibe tabela com pacote, versão atual e versão sugerida (sem range).

#### npm outdated

Executa `npm outdated --json` em cada diretório com `node_modules`. Exibe tabela com pacote, versão atual e última versão disponível.

#### npm audit

Executa `npm audit --json` em cada diretório com `node_modules`. Exibe o total por severidade (critical, high, moderate) e lista os pacotes com severidade critical ou high, com informações de fix quando disponíveis.

#### Node engine

Compara a versão major do Node.js em execução com o campo `engines.node` do `package.json` do diretório atual (`packages/tyforge`).

#### Docker images

Consulta a API do Docker Hub para verificar se as imagens referenciadas nos Dockerfiles estão na versão mais recente dentro do mesmo major/minor. Só roda se o Docker estiver acessível. Compara tags semver e reporta quando uma versão mais nova está disponível.

#### CSP workaround status

Verifica se o Docusaurus ainda gera inline scripts. Se não houver mais inline scripts, sugere que o workaround `generate-csp.js` pode ser removido.

## Terminal reporter

O `TerminalReporter` (`packages/tyforge/src/pre-commit/reporters/terminal.ts`) formata a saída para o terminal:

- Exibe progresso no formato `[N/total] check-name...`
- Para checks blocking que falham: saída em `stderr` com detalhes
- Para checks confirmable com warnings: exibe painel formatado e, em terminal interativo, solicita confirmação via prompt

### Comportamento em non-TTY

Se o terminal não for interativo (`!process.stdin.isTTY`), como em editores que executam hooks, o orquestrador exibe os warnings e **segue com o commit**, sem pedir confirmação. Checks blocking continuam bloqueando.

```typescript
if (result.status === "warn") {
  reporter.versionWarnings(result);
  if (process.stdin.isTTY) {
    const confirmed = await reporter.promptConfirmationAsync();
    if (!confirmed) {
      reporter.aborted();
      process.exit(1);
    }
  }
}
```

## Segurança

Todos os checks seguem práticas de segurança rigorosas:

- **Zero shell injection** — os comandos usam `execFileSync` ou `spawnSync` com array de argumentos separados. O `CheckFormat` usa `execSync`, mas com um comando constante. Nenhum check interpola strings em um comando de shell
- **Timeouts em todos os comandos** — cada comando tem timeout explícito, evitando que um processo travado bloqueie o commit indefinidamente
- **Isolamento de erros** — cada check captura suas próprias exceções e devolve um `ICheckResult`. O orquestrador decide se interrompe o commit

| Check | Timeout |
|-------|---------|
| `CheckTypecheck` | 120s |
| `CheckTests` | 180s |
| `CheckFormat` | 60s |
| `CheckPublishReady` | 15s por pacote |
| `CheckLint` | 120s |
| `CheckDocsBuild` | 120s |
| `CheckDockerBuild` | 300s |
| `CheckDeprecated` | 10s por pacote |
| `CheckVersions` (npm) | 30s por comando |
| `CheckVersions` (Docker Hub) | 20s por imagem |

## Como adicionar um check

1. Crie um arquivo em `packages/tyforge/src/pre-commit/checks/` (ex: `my-check.ts`)
2. Estenda a classe `Check` com a severidade apropriada:

```typescript
import { execFileSync } from "node:child_process";
import { Check } from "../check.base";

export class CheckMyCheck extends Check {
  constructor() {
    super("my check", "blocking"); // or "confirmable"
  }

  async run() {
    try {
      execFileSync("npm", ["run", "my-command"], {
        cwd: this.repoRoot(),
        stdio: "pipe",
        encoding: "utf-8",
        timeout: 60000,
      });
      return this.pass();
    } catch (e) {
      return this.fail(this.extractError(e));
    }
  }
}
```

3. Registre o check em `packages/tyforge/src/pre-commit/index.ts`:

```typescript
import { CheckMyCheck } from "./checks/my-check";

// Add to the appropriate array:
const blockingChecks: Check[] = [
  // ... existing checks
  new CheckMyCheck(),
];
```

4. Execute `npm run typecheck` para verificar que o código compila sem erros.
