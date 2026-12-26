---
title: Desenvolvimento
sidebar_position: 3
---

# Desenvolvimento

## Pré-requisitos

- Node.js >= 24
- npm

## Setup

```bash
git clone https://github.com/navegar-sistemas/tyforge.git
cd tyforge
npm install
npm run build
```

O build vem antes dos outros comandos: os pacotes `http`, `graphql`, `websocket` e `guard` importam o `tyforge` de `dist/`, e o linter roda a partir de `packages/guard/dist`.

## Comandos principais

Rodados na raiz do monorepo, os comandos passam por todos os pacotes de `packages/`:

| Comando | Descrição |
|---------|-----------|
| `npm run build` | `tsdown` em cada pacote — compila TypeScript e resolve path aliases |
| `npm run typecheck` | `tsc --noEmit` — verificação de tipos sem emitir arquivos |
| `npm run test` | `tsx --test` — executa os testes de cada pacote |
| `npm run guard` | `tyforge-guard` — linter de padrões do TyForge |
| `npm run guard -- --fix` | Auto-correção de violações do linter |
| `npm run format` | Prettier — formata `packages/*/src/**/*.ts` |
| `npm run format:check` | Prettier — só verifica a formatação |
| `npm run precommit` | Executa os checks do pre-commit sem fazer commit |

O CI (`.github/workflows/ci.yml`) roda `npm ci`, `build`, `typecheck`, `test`, `guard` e `npm audit --audit-level=moderate`.

## Documentação local

### Docusaurus (porta 4200)

```bash
cd docs && npm install && npm run start
```

### Docker (porta 4200)

```bash
cd docs && docker compose up
```

Sem um `docker-compose.override.yml` local, esse comando sobe a imagem de produção. Para o modo com hot reload, ver [Docker](./docker.md).

## Pre-commit hooks

O projeto usa Husky para executar verificações automáticas antes de cada commit. Os hooks são instalados automaticamente via `npm install` (script `"prepare": "husky"`).

O pre-commit é implementado em **TypeScript OOP** no diretório `packages/tyforge/src/pre-commit/`, não como shell script. Cada check é uma classe que estende `Check`, com reporters para formatação de output.

Os checks executados no pre-commit, em ordem. Todos são blocking, exceto o último, que é confirmable:

1. **typecheck** — `npm run typecheck`
2. **tests** — `npm run test`
3. **prettier** — `npx prettier --check`
4. **publish ready** — versões prontas para publicar (só na branch de release)
5. **tyforge-guard** — `npm run guard`
6. **docs build** — build da documentação Docusaurus
7. **docs Docker build** — build da documentação via Docker
8. **deprecated packages** — verificação de pacotes deprecated
9. **version check** — verificação de versões (outdated, audit, Node engine, Docker images e, no modo estrito, pinned versions)

Ver [Pre-commit](./pre-commit.md) para o comportamento de cada um.

## Estrutura do source

```
packages/
├── tyforge/         — pacote principal
├── http/            — @tyforge/http
├── graphql/         — @tyforge/graphql
├── websocket/       — @tyforge/websocket
└── guard/           — @tyforge/guard (linter tyforge-guard)
```

Dentro do pacote principal:

```
packages/tyforge/src/
├── result/          — Result<T, E>
├── exceptions/      — Tipos RFC 7807
├── type-fields/     — TypeField<TPrimitive, TFormatted> e implementações
├── schema/          — SchemaBuilder.compile(), batch processing
├── domain-models/   — Entity, ValueObject, Aggregate, Dto, DomainEvent, RepositoryCrud
├── domain/          — Specification, Repository, IPolicy, IFactory
├── application/     — UseCase, IMapper, CQRS, Saga
├── infrastructure/  — IUnitOfWork, IOutbox, ServiceBase
├── common/          — Paginated, IPaginationParams, Optional, ILogger
├── constants/       — OHttpStatus
├── tools/           — TypeGuard, ToolObjectTransform, ToolCliParser, ToolFileDiscovery, ToolGit
├── config/          — loadTyForgeConfig(), ITyForgeConfig
├── pre-commit/      — Pre-commit hooks em TypeScript OOP
└── index.ts         — API pública
```

## Path aliases

O pacote `tyforge` usa `@tyforge/*` como alias para `src/*`, configurado em `packages/tyforge/tsconfig.json`:

```json
{
  "compilerOptions": {
    "paths": {
      "@tyforge/*": ["./src/*"]
    }
  }
}
```

O `tsdown` resolve path aliases automaticamente no output `dist/`.

## Output

- **Formato**: ESM
- **Target**: ES2022
- **Saída**: `dist/`
- **Declarações**: `.d.ts` com declaration maps
- **Source maps**: `.js.map` gerados em `dist/`, fora do pacote `tyforge` publicado no npm

## Dependências

| Pacote | Tipo | Uso |
|--------|------|-----|
| `uuid` | runtime | `FId.generate()`, também usado por `DomainEvent` |
| `graphql`, `graphql-request` | runtime do `@tyforge/graphql` | Cliente GraphQL |
| `typescript` | dev | Compilador TypeScript |
| `tsdown` | dev | Bundler TypeScript com resolução de path aliases |
| `tsx` | dev | Execução de testes TypeScript |
| `prettier` | dev | Formatação do código |
| `husky` | dev | Pre-commit hooks |
| `zod` | benchmark/ | Benchmarks comparativos (package.json separado, pasta fora do git) |

## Mudanças recentes

### Migração para ESM

O `package.json` agora define `"type": "module"`. Toda a codebase é ESM nativo:

- **Bundler**: `tsdown` em vez de `tsc` + `tsc-alias`. O `tsdown` resolve path aliases e gera output ESM em um único passo
- **Imports**: `import.meta.url` em vez de `__dirname` (que não existe em ESM)
- **Exports**: `import` e `types` no campo `exports` do `package.json`, mais a condição `react-native` no pacote `tyforge` (sem `require`)

### TypeScript 6.0.2

Major upgrade do compilador. Zero breaking changes para o `tsconfig.json` atual do projeto. Todas as dependências (`@types/node`, `@docusaurus/tsconfig`) foram atualizadas em conjunto.

### uuid v13

O `uuid` v13 é ESM-only. O `@types/uuid` foi removido porque os tipos agora estão inclusos diretamente no pacote. Nenhuma mudança na API pública — `FId.generate()` continua funcionando normalmente.

### React 19.2.4

Major upgrade do React. O Docusaurus 3.9.2 suporta React 19 nativamente. O `react` e `react-dom` foram atualizados juntos para `19.2.4`.

### Política de versões

Desde a 0.3.0, os pacotes publicados usam ranges `^` em `dependencies` e em `peerDependencies` do `tyforge`. As ferramentas de build em `devDependencies` continuam em versão exata, e o `package-lock.json` commitado garante builds reproduzíveis:

```json
{
  "dependencies": {
    "uuid": "^13.0.2"
  },
  "devDependencies": {
    "typescript": "6.0.2",
    "tsdown": "0.22.0"
  }
}
```

Os ranges permitem que o consumidor deduplique dependências e receba patches transitivos. O `docs/package.json` e o da raiz, que não são publicados, usam só versões exatas. Para voltar à pinagem exata em tudo, use `pinning.strict: true` no `tyforge.config.json`.

### Override de serialize-javascript

O `docs/package.json` define, entre outros, um override para o `serialize-javascript`:

```json
{
  "overrides": {
    "serialize-javascript": "7.0.5"
  }
}
```

Esse override resolveu 19 vulnerabilidades HIGH que vinham de dependências transitivas do Docusaurus. O `serialize-javascript` 7.0.5 corrige as vulnerabilidades sem breaking changes.

### Pre-commit em TypeScript OOP

O pre-commit hook foi reescrito de shell script para **TypeScript OOP** no diretório `packages/tyforge/src/pre-commit/`. A estrutura inclui:

- `Check` — classe base abstrata para cada check
- `checks/` — implementações concretas dos checks
- `reporters/` — formatação de output (progresso e detalhes de cada falha)
- `index.ts` — orquestrador que executa todos os checks em sequência
