# Contexto completo — TyForge Monorepo

## O que é o TyForge

TyForge é um framework TypeScript que fornece validação de schemas type-safe, Result pattern e building blocks de Domain-Driven Design. Publicado como ESM (ES2022, Node.js >=24) no npm. A filosofia é zero boilerplate: instalar, importar, usar.

## Monorepo — 5 pacotes npm

| Pacote | Versão atual | Descrição |
|--------|-------------|-----------|
| `tyforge` | 0.5.0 | Core: TypeFields, Schema, Result, Exceptions, Domain Models, Tools, Pre-commit |
| `@tyforge/http` | 0.1.22 | HTTP client type-safe com ServiceHttp, security hardening, redirect blocking |
| `@tyforge/graphql` | 0.2.11 | GraphQL client com `graphql-request`, introspection blocking, variable sanitization |
| `@tyforge/websocket` | 0.1.22 | WebSocket client com reconnect, backoff+jitter, message sanitization |
| `@tyforge/guard` | 0.1.17 | Lint/análise estática: 18 regras em 4 categorias (typescript/convention/architecture/dsl) |

Conferir o que já está no npm com `npm view <pacote> version`. A publicação é feita da raiz com `npm publish --workspaces`.

## Histórico relevante

### `@tyforge/graphql` 0.2.0 (release 0.2.13 do core) — reescrita com graphql-request (BREAKING)

**Problema resolvido:** Double-serialization de variáveis. O schema usava `variables: { type: FString, keyType: FString, isMap: true }` que forçava objetos complexos por FString, causando `JSON.stringify` duplo.

**Mudanças:**

1. **`dto-graphql-request.ts`** — `variables` mudou de `Record<string, FString>` (isMap) para `FJson`
2. **`service-graphql.types.ts`** — `IGraphQLRequest.variables` agora é `FJson`
3. **`service-graphql.base.ts`** — reescrita completa:
   - Usa `GraphQLClient` e `ClientError` de `graphql-request` (v7.4.0) como transport layer
   - Mantém camada de segurança TyForge: introspection blocking, variable sanitization, DNS validation, header sanitization
   - Null-data guard: retorna `invalidResponse` quando `client.request()` retorna `null`/`undefined`
   - HTTP 5xx em `ClientError` mapeado para `networkError` (antes era `invalidResponse`)
   - `IGraphQLError` mapeado via `.map()` em vez de type predicate (compatível com `GraphQLError` do pacote `graphql`)
   - Removed `unwrapStringMap()` (causava double-serialization)
4. **`tsdown.config.ts`** — `neverBundle: ["tyforge", "graphql-request", "graphql"]`
5. **`package.json`** — adicionou as dependências `graphql` e `graphql-request` (hoje `^16.13.2` e `^7.4.0`)
6. **`__tests__/service-graphql.test.ts`** — reescrita completa:
   - Mock usa `new Response()` nativo (Node.js 24) em vez de objetos parciais
   - Headers assertions em lowercase (`authorization`, `x-custom`) — `Headers` normaliza
   - operationName tests verificam error handling (comportamento real), não body do request (controlado pelo graphql-request)
   - 61/61 testes passando, typecheck limpo

### Mudanças posteriores no core

- **0.3.0** — política de pinagem: `dependencies` e `peerDependencies` usam `^`; `pinning.strict: true` reativa a versão exata
- **0.4.0** — `toJSON()` sem parâmetros e sempre público; `serialize(level, config?)` com nível obrigatório
- **0.4.1** — correções de SSRF em `FUrlOrigin` e `isPrivateIp`, e de prototype pollution em arrays aninhados
- **0.5.0** — datas inexistentes recusadas; `FCodeName*`; catálogo (`tyforge-catalog`); `DtoIn`/`DtoOut` fora de HTTP; guard compatível com TypeScript 7

O histórico completo está em `docs/docs/guia/CHANGELOG.md`.

### Prompts

- **`prompts/usage-guide.md`** — guia de uso do framework
- **`prompts/shared/`** — padrões de Entity, ValueObject, Mapper e Repository, segurança e atualização de versão
- **`prompts/react-native/`** — formulários e stores em projetos React Native + TyForge
- **`prompts/disclaimers/`** — avisos por setor (instituições financeiras)
- **`prompts/context.md`** — este arquivo

## Pendências conhecidas

1. **Security findings:**
   - Sem timeout default em HTTP/GraphQL — requests sem `timeout` ficam sem limite
   - `Dockerfile.sandbox` usa a tag `node:24-slim` (mutável) — considerar digest pin
   - TOCTOU em hook setup do guard (check existence → write não é atômico)
2. Não existe script `npm run release` na raiz

`npm run precommit` roda da raiz (`/tyforge/`), não de `packages/tyforge/`.

## Arquitetura relevante

### Services — cadeia de segurança

```
Input → DtoGraphQLRequest (FJson variables) → introspection check → variable sanitization
→ auth headers → header sanitization → DNS validation → GraphQLClient (graphql-request)
→ redirect: "error" → response → null-data check → ClientError mapping → Result<T, Exceptions>
```

### Pre-commit — ordem de execução

```
[1/9] typecheck
[2/9] tests
[3/9] prettier
[4/9] publish ready     ← só na branch de release
[5/9] lint (guard)
[6/9] docs build
[7/9] Docker build (imagem da documentação)
[8/9] deprecated packages
[9/9] version check (confirmable)
```

### Conditional exports React Native

```
tyforge/                    → funciona
tyforge/result              → funciona
tyforge/type-fields         → funciona
tyforge/schema              → funciona (parallel degrada para sequencial)
tyforge/exceptions          → funciona
tyforge/tools               → funciona
tyforge/config              → BLOQUEADO (react-native: null)
tyforge/tools/network-security → BLOQUEADO (react-native: null)
tyforge/infrastructure/service-base → BLOQUEADO (react-native: null)
```

Metro não suporta `exports` nativamente — `metro.config.js` com `resolveRequest` manual obrigatório. Exemplo em `examples/react-native/metro.config.js`.

## Convenções críticas do projeto

- **Conventional Commits** em português, sem Co-Authored-By ou atribuição de IA
- **Dependências** — `dependencies` e `peerDependencies` com `^`; devDependencies de build em versão exata; `package-lock.json` sempre commitado; `pinning.strict: true` exige versão exata em tudo
- **Zero `any`, `as`, `!`, `@ts-ignore`, `export default`**
- **Prefixos**: F (TypeFields), T (types), I (interfaces), O (const objects), E (const enums), Dto, DtoReq, DtoRes, DtoIn, DtoOut, Exception, Event, Repository, Mapper
- **CHANGELOG**: raiz = 10 últimas versões, docs = completo, nunca alterar entries commitados
- **Build limpo**: zero erros E zero warnings em typecheck, test, lint, build
- **Pre-commit**: nunca commitar com erros/warnings. Warnings de versão requerem aprovação do usuário
- **`git stash` proibido** a menos que o usuário mande explicitamente
- **Comando "change"**: verificar versão no npm, incrementar se necessário, atualizar CHANGELOGs e peerDeps
- **Segurança > Performance > SOLID > Clean Code** — nesta ordem absoluta
