---
id: CHANGELOG
title: Changelog
sidebar_position: 0
---

# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [0.5.0] - 2026-12-30

> **Atenção ao atualizar**
>
> - **Datas inexistentes são recusadas:** `2026-02-30` virava 2 de março sem avisar. Agora dá erro no `create()` e também no `assign()`, então um texto desses já gravado no banco passa a falhar na leitura.
> - **Casas decimais:** números com expoente, como `1e-11`, passavam do limite de casas. Agora são recusados.
> - **Descrições fixas:** `getDescription()` e `getShortDescription()` dos TypeFields de data e do `FJson` devolvem um texto fixo, e não mais o valor. Para mostrar o valor, use `formatted()` ou `toString()`.
> - **Pacotes `@tyforge/*`:** atualize `@tyforge/http`, `@tyforge/graphql` e `@tyforge/websocket` junto com o core, porque as versões anteriores exigem `tyforge@^0.4.0`.

### Added
- `FCodeNamePascalCase`, `FCodeNameCamelCase` e `FCodeNameUpperSnakeCase`: nomes que viram código, com recusa de palavras reservadas. Os três estendem a classe abstrata `FCodeName`
- `tyforge/type-fields/catalog.json`: catálogo dos TypeFields com nome, categoria, tipo primitivo, limites, valores do enum e descrições, gerado no build a partir do código
- `tyforge-catalog`: comando que junta os TypeFields do TyForge com os do projeto em um único JSON
- `ToolCompilerLoader` (`tyforge/tools/compiler-loader`): carrega a API do compilador do TypeScript instalado no projeto
- `TypeGuard.countDecimals()`: conta as casas decimais de um número, inclusive dos escritos com expoente
- Prefixos `DtoIn` e `DtoOut` para entrada e saída fora de HTTP, os dois sobre `Dto`

### Fixed
- Os seis TypeFields de data aceitavam dias que não existem no mês e devolviam outra data
- `FFloat`, `TypeGuard.isNumber()` e o `decimalPrecision` do `config` contavam `1e-7` como zero casas decimais
- `@tyforge/guard`: parava com `Cannot read properties of undefined` em projetos com TypeScript 7, que não traz mais a API do compilador. Agora aceita o `@typescript/typescript6` e, se ele faltar, diz o que instalar

### Changed
- `typescript` e `@typescript/typescript6` são `peerDependencies` opcionais do core, usadas só pelo `tyforge-catalog` e pelo `ToolCompilerLoader`
- `@tyforge/guard`: `@typescript/typescript6` é `peerDependency` opcional
- `@tyforge/http` (`0.1.22`), `@tyforge/graphql` (`0.2.11`), `@tyforge/websocket` (`0.1.22`): `peerDependencies` e `devDependencies` atualizadas para `tyforge@^0.5.0`
- `@tyforge/guard` (`0.1.17`): `devDependencies` atualizada para `tyforge@^0.5.0`

### Documentation
- Novas páginas: nomes de código, catálogo, TypeFields do projeto, exceptions do projeto e "Flexibilizações e ADR"
- Exemplos de UseCase padronizados: a exception volta no `Result`, e o `throw` é flexibilização pontual registrada em ADR
- Exemplos `09` (exception do projeto), `10` (erro no `Result`) e `11` (`DtoIn` e `DtoOut`) ampliados

## [0.4.1] - 2026-12-26

### Security
- `FUrlOrigin`: `http://localhost.evil.com` e `http://localhost@10.0.0.5` eram aceitos, o que permitia contornar a proteção contra SSRF. O HTTP agora só é aceito quando o host é exatamente `localhost` ou `127.0.0.1`
- `FUrlOrigin` e `ToolNetworkSecurity.isPrivateIp()`: endereços IPv6 privados fora dos prefixos `fc00:`, `fd` e `fe80:` passavam, assim como IPv4 privado embutido em IPv6 na forma hexadecimal (`::ffff:a00:1`). Agora cobrem `fc00::/7`, `fe80::/10`, `::`, IPv4-mapped, IPv4-compatible e NAT64
- `ServiceGraphQLSecurity.sanitizeVariables()` e `ServiceWebSocketSecurity.sanitizeMessage()`: `__proto__`, `constructor` e `prototype` não eram removidos de objetos dentro de arrays aninhados (`[[{...}]]`). O limite de 50 níveis passa a valer também para esses arrays

### Fixed
- `isPrivateIp()` e `FUrlOrigin`: a faixa pública `100.128.0.0` a `100.129.255.255` era tratada como privada, e `FUrlOrigin` recusava domínios como `10.example.com`
- Documentação, READMEs e prompts revisados contra o código: pacotes, imports, assinaturas, limites, valores impressos e nomes que não existiam foram corrigidos, e TypeFields, exceções e regras do linter que faltavam foram documentados
- Exemplo `14`: a listagem sem parâmetros falhava com o repositório vazio ou com mais de 100 itens
- Exemplo `15`: o `DtoRes` não tinha o campo `status`, que é obrigatório
- Exemplo React Native atualizado de `tyforge@0.2.11` para `0.4.0`, com o lockfile refeito

### Changed
- `@tyforge/http` (`0.1.21`), `@tyforge/graphql` (`0.2.10`), `@tyforge/websocket` (`0.1.21`), `@tyforge/guard` (`0.1.16`): bump de versão para publicação

### Já publicado na 0.4.0
Mudanças que saíram na `0.4.0` sem registro na entry daquela versão:
- `FMapKey`: novo TypeField, usado como `keyType` padrão dos mapas. O `keyType` passou a ser opcional, e um `keyType` inválido lança erro
- `isMap` aceita schema aninhado, e `toJSON()` redige os campos com `expose` dentro de mapas de objetos
- `batchCreate()` com `concurrency > 1`: aprovava dados inválidos em objetos aninhados, arrays de objetos e classes próprias, e podia devolver valores errados (`FCurrency` de `1.5` virava 1,5 centavo). Agora dá o mesmo resultado do modo sequencial
- Erros em arrays e mapas de objetos apontam para o item que falhou
- `validate` deixou de ser ignorado no atalho `[config]`
- `DtoGraphQLRequest`: nomes de header com caracteres de controle são recusados
- `FDateTimeISOCompact` e `FDateTimeISOFullCompact`: `formatted()` usa UTC-3, como a leitura e a escrita
- `tyforge-guard --staged` funciona dentro de cada pacote do monorepo

## [0.4.0] - 2026-12-22

> **Atenção ao atualizar**
>
> - **`toJSON()` é sempre público:** ele não recebe mais parâmetros. Para escolher o nível, use o método novo `serialize(exposeLevel, config?)`: `toJSON(config, "redacted")` vira `serialize("redacted", config)`. Use `serialize("redacted")` para gravar no banco. Em `toPrimitives(input, exposeLevel)` o nível passa a ser obrigatório.
> - **Persistência em JavaScript puro:** sem o compilador, `toJSON(config, "redacted")` ignora os parâmetros e passa a gravar `"[REDACTED]"` nos campos protegidos. Troque por `serialize("redacted")`.
> - **Override de `toJSON()`:** um domain model aninhado passa a ser lido por `serialize()`. Quem sobrescreve `toJSON()` deve sobrescrever `serialize()`.
> - **`equals()`:** value objects e DTOs que diferem só em campos `private` ou `redacted` deixam de ser iguais.
> - **Datas compactas:** `FDateTimeISOCompact` e `FDateTimeISOFullCompact` são lidas em UTC-3. Em servidores com outro fuso, a mesma string passa a representar outro instante.
> - **Dados já gravados:** esta versão não corrige dias ou horas perdidos em regravações anteriores de `FDateISODate` e `FDateTimeISOFullCompact`.

### Added
- `serialize(exposeLevel, config?)` em todos os domain models: serializa no nível escolhido (`"public"`, `"private"` ou `"redacted"`), que é obrigatório

### Security
- `toJSON()`: `expose` declarado em schemas aninhados (objeto inline, `{ type: {...} }` e arrays) era ignorado e o valor saía em texto puro na saída pública. Agora é redigido
- Um `exposeLevel` desconhecido em runtime mostrava todos os campos. Agora vale como `"public"`
- `ValueObject.equals()` comparava a saída pública, então dois objetos com senhas diferentes eram iguais. Agora compara os valores reais
- `semver` atualizado para `7.8.6` no lockfile para resolver [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6) (moderate, build-time only)
- `tsx` atualizado de `4.21.0` para `4.23.16` em todos os pacotes — traz `esbuild` corrigido para [GHSA-g7r4-m6w7-qqqr](https://github.com/advisories/GHSA-g7r4-m6w7-qqqr) (low, build-time only)

### Fixed
- `toJSON()` e `toPrimitives()`: a mesma instância usada em mais de um campo virava `undefined` a partir da segunda ocorrência
- `toJSON()`: o `exposeLevel` não era repassado aos domain models aninhados, que saíam sempre como `"public"`
- `toJSON()` e `toPrimitives()`: referência circular entre domain models ou em arrays estourava a pilha. Agora vira `undefined`
- `JSON.stringify()` de um domain model dentro de objeto ou array ignorava o formato das datas de cada TypeField
- `FDateISODate`: `toString()` devolvia o dia anterior, perdendo um dia a cada ida e volta ao banco
- `FDateISODate` e `FDateISOCompact`: `formatted()` podia mostrar o dia anterior em fusos a oeste de UTC
- `FDateTimeISOCompact` e `FDateTimeISOFullCompact`: a leitura usava o fuso da máquina e a escrita, UTC-3. Agora as duas usam UTC-3
- `FDateTimeISOCompact`: não conseguia ler a própria saída (`20260527T223015`). A entrada com separadores (`20260527T22:30:15`) continua aceita
- Exemplos `05`, `06`, `07`, `10`, `11` e `14` paravam com erro ao serem executados
- `examples/tsconfig.json` apontava para um `tsconfig.base.json` inexistente, e o typecheck dos exemplos falhava
- `CheckLint` e CI: o `tyforge-guard` rodava na raiz do monorepo, onde não encontrava arquivos, e sempre passava. Agora roda em cada pacote, via `npm run guard`

### Changed
- **BREAKING:** `toJSON()` não recebe mais `config` nem `exposeLevel` e é sempre público; antes era `toJSON(config?, exposeLevel?)`. Em `toPrimitives(input, exposeLevel)` o nível é obrigatório
- `peerDependencies` e `devDependencies` internas atualizadas para `tyforge@^0.4.0`
- `TypeGuard.isRecord()` não cria mais uma exceção para responder `false`
- Documentação e prompts: exemplos de persistência, domain events, DTOs, repositórios e datas corrigidos; links quebrados, diagrama e avisos de build resolvidos
- Prompt: `usage-guide.md` — guia de uso do TyForge para IAs
- `@tyforge/http` (`0.1.20`), `@tyforge/graphql` (`0.2.9`), `@tyforge/websocket` (`0.1.20`), `@tyforge/guard` (`0.1.15`): bump de versão para publicação

## [0.3.0] - 2026-05-27

### Added
- `pinning.strict` no `tyforge.config.json` — opt-in para reativar a pinagem exata universal (`CheckVersions` rejeita ranges; `CheckPublishReady` exige versão exata nas deps internas)
- `publish.releaseBranch` no `tyforge.config.json` — define a branch onde o `CheckPublishReady` valida publish-readiness (default `"main"`)

### Changed
- Política de pinagem alinhada ao modelo lib-padrão: `dependencies` (runtime) e `peerDependencies` usam caret (`^`); `devDependencies` de build seguem exatas, com o `package-lock.json` como fonte de reprodutibilidade
- `peerDependencies` internas (`@tyforge/* → tyforge`) usam `^` — quebra a cascata de re-publicação a cada patch do core
- `CheckVersions`: verificação de pinagem agora é condicional a `pinning.strict` (default `false`, ranges permitidos)
- `CheckPublishReady`: roda apenas na branch de release (`publish.releaseBranch`); valida deps internas por satisfação de range em vez de igualdade exata
- Raiz do monorepo resolvida em `Check.repoRoot()` (busca por `package.json` com `workspaces`) — elimina os caminhos relativos `../../../../..` frágeis
- `@tyforge/http` (`0.1.19`), `@tyforge/graphql` (`0.2.8`), `@tyforge/websocket` (`0.1.19`), `@tyforge/guard` (`0.1.14`): bump de versão para publicação
- `peerDependencies` e `devDependencies` atualizados para `tyforge@^0.3.0`

## [0.2.22] - 2026-05-09

### Security
- `uuid` atualizado de `13.0.0` para `13.0.2` para resolver [GHSA-w5hq-g745-h8pq](https://github.com/advisories/GHSA-w5hq-g745-h8pq) (moderate) — buffer bounds check em `v3`/`v5`/`v6` quando `buf` é fornecido. TyForge usa apenas `v4`/`v7`/`validate`/`version` (não afetadas em runtime), mas o pin exato propagava o package vulnerável para consumers via `npm audit`
- `tsdown` atualizado de `0.21.6` para `0.22.0` em todos os pacotes — traz `defu@^6.1.7` patched que resolve [GHSA-737v-mqg7-c878](https://github.com/advisories/GHSA-737v-mqg7-c878) (high, prototype pollution em devDep transitiva, build-time only)

### Changed
- `service-graphql.base.ts`: substitui literal `500` por `OHttpStatus.INTERNAL_SERVER_ERROR` (regra `no-magic-http-status`)
- Comentários e nomes de teste acima de 80 colunas reformatados em `@tyforge/http`, `@tyforge/graphql`, `@tyforge/websocket` e `@tyforge/guard`
- `@tyforge/graphql` (`0.2.7`), `@tyforge/http` (`0.1.18`), `@tyforge/websocket` (`0.1.18`), `@tyforge/guard` (`0.1.13`): bump de versão para publicação
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.22`

## [0.2.21] - 2026-04-06

### Added
- `FMoney.formattedCurrency()`: formatação com símbolo de moeda via `Intl.NumberFormat` locale-aware — `"R$ 1.234,56"` (br), `"$1,234.56"` (us)
- `TypeField.formatCurrency()`: método protegido para formatação monetária com cache de `Intl.NumberFormat`
- `TypeField.formatDateLocale()`: método protegido para formatação de datas via `Intl.DateTimeFormat` com cache
- `TypeField.normalizeFormInput("currency")`: novo target que limpa símbolos (`R$`, `$`) e separadores de milhar de inputs monetários
- `FDate.formatted("display")`: formatação locale-aware de datas — `"25/03/2026"` (br), `"03/25/2026"` (us)
- `FDate.formatted("display")` com hora: `"25/03/2026 14:30"` (br) para subclasses com `hasTime = true`
- `FDate.formatted("data")`: mantém formato ISO para persistência/API
- Prompt: `value-object-pattern.md` — padrão ValueObject (sem id, sem Repository, compõe Aggregates)

### Changed
- `FCurrency.formCreate()` / `formAssign()` usam target `"currency"` — aceitam input com símbolo e máscara (`"R$ 1.234,56"`)
- `FDate.formatted()` agora é locale-aware por default (target `"display"`) em vez de retornar ISO
- Prompts reorganizados em `react-native/`, `nestjs/`, `shared/`, `disclaimers/`
- Prompt `form-validation-pattern.md` simplificado — DtoReq + validação por campo no blur, sem hooks customizados
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.21`

## [0.2.20] - 2026-04-01

### Added
- `FBankAccountType`: TypeField enum para tipo de conta bancária (checking, savings, salary, payment) com `OBankAccountType`
- `FBoletoBarcode`: TypeField para código de barras de boleto bancário (44 dígitos com validação mod 11)
- `FZipCode`: TypeField locale-aware para CEP/ZIP (BR: 8 dígitos, US: 5 ou 9 dígitos) com `formatted()` mascarado
- `FPhoneNumber`: TypeField locale-aware para telefone/celular (BR: 10-11 dígitos, US: 10 dígitos) com `formatted()` mascarado
- `FTransactionPassword`: TypeField para senha transacional/PIN bancário (4-8 dígitos, rejeita sequenciais e repetidos)

### Fixed
- Sandbox: remove wrapper `script` do comando sandbox para corrigir resize do terminal (SIGWINCH não era propagado)


### Changed
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.20`

## [0.2.19] - 2026-04-01

### Added
- `FIdSeq`: TypeField para IDs sequenciais de banco (auto-increment) — valida inteiro positivo, sem dependência de UUID
- `TEntityId`: union type `FId | FIdSeq` — Entity e RepositoryCrud aceitam ambos os tipos de identificador

### Changed
- `Entity.id` alterado de `FId` para `TEntityId` — suporta UUID e auto-increment
- `Repository`, `RepositoryRead`, `RepositoryWrite`, `RepositoryCrud` aceitam `TEntityId` em vez de `FId`
- `@tyforge/graphql` (`0.2.4`), `@tyforge/http` (`0.1.15`), `@tyforge/websocket` (`0.1.15`), `@tyforge/guard` (`0.1.10`): bump de versão para publicação
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.19`
- `.mcp.json` removido do tracking git (host-specific)
- Documentação: filenames `.format_vo.ts` corrigidos para `.typefield.ts` em todos os docs

## [0.2.18] - 2026-03-31

### Changed
- Regra de versionamento por branch — versões e CHANGELOGs só são alterados na main
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.18`

## [0.2.17] - 2026-03-31

### Added
- `FPassword.getStrength(value)`: método estático que retorna `IPasswordStrength` com resultado individual de cada regra (length, uppercase, lowercase, digit, special) — permite indicador de força de senha em UI
- `FPassword.isWeak(value)`: método estático que detecta senhas previsíveis (caracteres repetidos, dígitos sequenciais, padrões de teclado como qwerty/azerty)
- `IPasswordStrength`: interface exportada com os 5 campos booleanos de força

### Changed
- `FPassword.validateRules()`: usa `getStrength()` internamente e rejeita senhas detectadas por `isWeak()` com `ExceptionValidation` descritiva
- Prettier integrado ao projeto (printWidth: 80, `.prettierrc.json`, `.editorconfig`)
- Nova regra guard `max-line-length` (80 colunas)
- Novo pre-commit check `CheckFormat` (prettier --check)
- `@tyforge/graphql` (`0.2.2`), `@tyforge/http` (`0.1.13`), `@tyforge/websocket` (`0.1.13`), `@tyforge/guard` (`0.1.8`): bump de versão para publicação
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.17`

## [0.2.16] - 2026-03-31

### Fixed
- `isInternalDep`: lógica corrigida — `startsWith("tyforge")` dava falso positivo em pacotes externos como `tyforge-xyz`; substituído por match exato `tyforge` + prefix `@tyforge/`
- `RANGE_REGEX`: removida segunda alternativa `[\s-]\d` que flagrava pre-releases numéricos (`1.0.0-1`) como versão não pinada
- `IInternalDep.section`: campo removido — era coletado mas nunca lido (dead code)
- CHANGELOG: adicionada entry retroativa para `0.2.14` (publicada no npm sem entry)
- CHANGELOG: acentos corrigidos na entry `0.2.14`

### Changed
- `@tyforge/graphql` (`0.2.1`), `@tyforge/http` (`0.1.12`), `@tyforge/websocket` (`0.1.12`), `@tyforge/guard` (`0.1.7`): bump de versão para publicação
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.16`

## [0.2.15] - 2026-03-31

### Changed
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.15`

## [0.2.14] - 2026-03-31

### Changed
- `CheckPublishReady`: validação expandida para todos os pacotes internos do monorepo — verifica consistência de versão e pinagem de qualquer dependência `tyforge` ou `@tyforge/*` entre pacotes (antes verificava apenas `tyforge` core)
- `CheckPublishReady`: removido `as` cast no catch — usa `extractError()` da classe base
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.14`

## [0.2.13] - 2026-03-31

### Changed
- `@tyforge/graphql` (`0.2.0`): transport layer migrado para `graphql-request` (v7.4.0) — substitui implementação manual com fetch
- `@tyforge/graphql` (`0.2.0`): `DtoGraphQLRequest.variables` alterado de `Record<string, FString>` para `FJson` — corrige double-serialization de variáveis complexas
- `@tyforge/graphql` (`0.2.0`): null-data guard — retorna `invalidResponse` quando `data` é `null`/`undefined` sem erros GraphQL
- `@tyforge/graphql` (`0.2.0`): HTTP 5xx em `ClientError` mapeado para `networkError` (antes era `invalidResponse`)
- `@tyforge/graphql` (`0.2.0`): erro GraphQL `IGraphQLError` mapeado via `.map()` em vez de type predicate — compatível com `GraphQLError` do pacote `graphql`
- Pre-commit: `CheckPublishReady` movido para posição 3 (após typecheck e tests, antes de lint)
- `@tyforge/http` (`0.1.11`), `@tyforge/websocket` (`0.1.11`), `@tyforge/guard` (`0.1.6`): bump de versão para publicação
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.13`

### Fixed
- `@tyforge/graphql`: double-serialization de variáveis — objetos complexos eram stringificados duas vezes via `Record<string, FString>` + `unwrapStringMap()`

## [0.2.9] - 2026-03-31

### Fixed
- `CheckPublishReady` agora verifica TODOS os pacotes do monorepo (antes verificava apenas o core porque `find .` rodava do cwd `packages/tyforge`)

## [0.2.8] - 2026-03-31

### Fixed
- `CheckPublishReady`: distingue npm offline (erro) de pacote não publicado (OK)
- `CheckLint`: verifica se guard binary existe antes de executar
- Guard: `no-console.rule.ts` referenciava path antigo `"lint/"` — corrigido para `"guard/"`

### Removed
- 3 browser stubs redundantes (`tyforge-config.browser`, `network-security.browser`, `service.base.browser`) — barrel principal já não importa `node:`
- 3 entries mortos do `browser` field no `package.json` — mantém apenas `batch-parallel`

### Changed
- Documentação de `ToolNetworkSecurity` corrigida — não é chamado automaticamente, disponível via subpath para override

## [0.2.7] - 2026-03-31

### Fixed
- `@tyforge/http`, `@tyforge/graphql`, `@tyforge/websocket` (`0.1.8`): `ToolNetworkSecurity` via lazy `await import()` — elimina `node:dns/promises` do bundle React Native

### Changed
- `CheckVersions` agora é blocking — bloqueia commit se versão já publicada no npm ou peerDependencies desatualizadas

## [0.2.6.1] - 2026-03-31

### Fixed
- `@tyforge/http`, `@tyforge/graphql`, `@tyforge/websocket` (`0.1.7`): `ToolNetworkSecurity` agora importado via `await import()` (lazy) em vez de import estático — elimina `node:dns/promises` do bundle React Native

## [0.2.6] - 2026-03-31

### Changed
- `ServiceBase.validateEndpointDns()` agora retorna `true` por padrão — DNS validation movida para os pacotes de serviço (`@tyforge/http`, `@tyforge/graphql`, `@tyforge/websocket`) via override
- `ServiceBase` re-exportado no barrel principal — zero dependências `node:`, seguro para React Native/browser
- `@tyforge/http`, `@tyforge/graphql`, `@tyforge/websocket` atualizados para `0.1.6`

## [0.2.5] - 2026-03-30

### Added
- Conditional exports com condição `react-native` — subpaths universais resolvem normalmente, subpaths Node.js-only (`./config`, `./tools/network-security`, `./infrastructure/service-base`) retornam `PackagePathNotExportedError` em build-time no Metro

### Changed
- `@tyforge/http`, `@tyforge/graphql`, `@tyforge/websocket` atualizados para `0.1.5`
- `@tyforge/guard` atualizado para `0.1.1`
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.5`

## [0.2.4] - 2026-03-30

### Fixed
- Runtime crash em React Native/Hermes: `react-native` field no formato objeto corrompia resolução de módulos no Metro — removido

### Added
- Pacote `@tyforge/guard` — análise estática separada do core com regras classificadas em typescript, convention, architecture e dsl

### Changed
- Lint movido de `packages/tyforge/src/lint` para `packages/guard` (`@tyforge/guard`)
- CLI renomeado de `tyforge-lint` para `tyforge-guard`
- `@tyforge/http`, `@tyforge/graphql`, `@tyforge/websocket` atualizados para `0.1.4`

## [0.2.3] - 2026-03-30

### Added
- Browser/React Native stubs para `TyForgeConfig`, `ToolNetworkSecurity` e `ServiceBase` via `browser` e `react-native` fields no package.json
- Exemplo React Native com Expo para teste de compatibilidade
- Pacote `@tyforge/examples` com exemplos simples e React Native

### Changed
- Exemplos movidos de `packages/tyforge/src/examples` para `packages/examples/simple`
- `@tyforge/http`, `@tyforge/graphql`, `@tyforge/websocket` atualizados para `0.1.3`

## [0.2.2] - 2026-03-30

### Fixed
- Nginx container restart loop: `mkdir() "/var/cache/nginx/client_temp" failed (13: Permission denied)` — diretórios temp criados no Dockerfile com `chown nginx:nginx` e tmpfs montado com `uid=101,gid=101`

### Changed
- `@tyforge/http`, `@tyforge/graphql`, `@tyforge/websocket` atualizados para `0.1.2`
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.2`

## [0.2.1] - 2026-03-30

### Added
- README.md em todos os pacotes (`packages/tyforge`, `packages/http`, `packages/graphql`, `packages/websocket`)

### Changed
- `@tyforge/http`, `@tyforge/graphql`, `@tyforge/websocket` atualizados para `0.1.1`
- `peerDependencies` e `devDependencies` atualizados para `tyforge@0.2.1`

## [0.2.0] - 2026-03-29

### Added
- Monorepo com npm workspaces: `packages/tyforge`, `packages/http`, `packages/graphql`, `packages/websocket`
- Pacote `@tyforge/websocket`: `ServiceWebSocket` com connect/disconnect/send/subscribe/unsubscribe, reconnect com jitter e delay cap, `ExceptionWebSocket` com 8 factory methods, `ServiceWebSocketSecurity` com sanitização recursiva
- `ServiceBase` — classe abstrata base para todos os serviços (HTTP, GraphQL, WebSocket) com `endpoint`, `getAuthHeaders` e `validateEndpointDns`
- `ToolNetworkSecurity` — resolução DNS e validação contra ranges privados (SSRF protection)
- `ICreatableStatic<TInstance>` no schema type system — permite ValueObjects como tipo de campo no schema
- `Paginated` — ValueObject com schema, `create`/`assign` schema-compatible, getter/setter para `totalItems`, `totalPages` derivado
- `FSortOrder` — TypeField enum para ordenação (`asc`/`desc`)
- `IRepositoryCore` → `Repository` (classe abstrata base), `RepositoryRead`, `RepositoryWrite`, `RepositoryCrud`
- `IRepositoryWrite` — interface segregada para operações de escrita
- Lint rule AST `no-invalid-factory-signature` — valida que classes schema-compatible têm `create/assign(raw, fieldPath)` com nomes e tipos corretos
- Lint rule AST `no-public-constructor-domain` — valida constructor private/protected e `new` somente em `create`/`assign`
- `AstAnalyzer` e `AstRule` — infraestrutura AST no linter via TypeScript compiler API com resolução completa de herança
- `TyForgeConfig` — classe com Result pattern para carregamento de configuração
- `OValidateLevel`, `ORuleSeverity`, `TRuleSeverity` — const enums para configuração
- `OBackoffStrategy`, `TBackoffStrategy` — const enum para estratégia de retry
- `OCircuitBreakerState`, `TCircuitBreakerState` — const enum para estado do circuit breaker
- `DomainEventDispatcher` — tipagem forte com `FString`, `FInt`, `Result`, `Exceptions`

### Changed
- `ServiceHttp`, `ServiceGraphQL`, `ServiceWebSocket` agora extendem `ServiceBase`
- `ServiceHttp.baseUrl` renomeado para `endpoint` (contrato de `ServiceBase`)
- Sanitização recursiva (GraphQL/WebSocket) retorna `Result` — profundidade excedida gera erro explícito
- `Paginated` extende `ValueObject` (não `ClassDomainModels` direto)
- `Paginated.create` e `assign` são schema-compatible `(raw: T, fieldPath: string)`
- Repositórios migrados de interfaces para classes abstratas (`Repository`, `RepositoryRead`, `RepositoryWrite`, `RepositoryCrud`)
- `IRepositoryOptions` removido — transações gerenciadas por `IUnitOfWork`
- `IAuditEntry`, `IOutboxEntry` — primitivos substituídos por TypeFields
- `ICircuitBreakerConfig`, `IRetryPolicyConfig` — primitivos substituídos por TypeFields, union literals por const enums
- `ExceptionUnexpected.log` agora non-enumerable
- `DomainEvent` e `IntegrationEvent` — removidos `assertQueueName`/`assertSource` redundantes e `toJSON` override desnecessário
- `TQueueName` type alias removido (queueName agora é `FString`)
- `IPaginationParams.sortOrder` agora usa `FSortOrder` em vez de union literal
- `Paginated.totalItems` renomeado de `total` (ambíguo)

### Security
- SSRF: bloqueio de IPs privados em `FUrlOrigin` (10.x, 172.16-31.x, 192.168.x, 169.254.x, 127.x, CGNAT, IPv6)
- SSRF: DNS rebinding protection via `validateEndpointDns()` em todos os serviços
- SSRF: `redirect: "error"` em fetch HTTP e GraphQL
- DoS: limite de 10MB em respostas HTTP/GraphQL
- DoS: profundidade máxima 50 na sanitização recursiva (GraphQL/WebSocket)
- DoS: WebSocket reconnect com jitter (50-100%) e delay cap 30s
- DoS: timeout GraphQL validado 1-300000ms
- DoS: limite 1MB no config loader do linter
- Filesystem: symlink check via `lstatSync` antes de write em hook setup
- Filesystem: path traversal validation no lint config writer
- Info disclosure: `ExceptionUnexpected.log` non-enumerable
- ReDoS: regex ancorada com `^$` em `matchGlob`
- Prototype pollution: `DANGEROUS_KEYS` filtering em `MapCreatableHandler` (SchemaBuilder isMap)
- SSRF: IPv4-mapped IPv6 (`::ffff:10.0.0.1`) detection em `ToolNetworkSecurity`
- DoS: limite de 10MB em mensagens WebSocket antes do `JSON.parse`

## [0.1.30] - 2026-03-29

### Added
- Módulo GraphQL (`tyforge/graphql`): abstração de GraphQL client com `ServiceGraphQL`, `ServiceGraphQLSecurity` e `ExceptionGraphQL`
- `ServiceGraphQL`: classe abstrata base com `fetch()` nativo, Result pattern e métodos `query()` e `mutation()`
- `ServiceGraphQLSecurity`: bloqueio de introspection queries, sanitização recursiva de variables contra prototype pollution, validação HTTPS
- `ExceptionGraphQL`: exceções GraphQL com factory methods (`queryFailed`, `mutationFailed`, `networkError`, `unauthorized`, `timeout`, `invalidResponse`, `unsafeQuery`)
- Detecção automática de `UNAUTHENTICATED` via `extensions.code` ou `message` nos erros GraphQL
- Extração automática de `operationName` do document GraphQL
- Subpath export `tyforge/graphql` no `package.json`
- Testes para `ServiceGraphQL`, `ServiceGraphQLSecurity` e `ExceptionGraphQL`
- Documentação do módulo GraphQL

## [0.1.29] - 2026-03-28

### Added
- Módulo HTTP (`tyforge/http`): abstração de HTTP client com `ServiceHttp`, `ServiceHttpSecurity` e `ExceptionHttp`
- `ServiceHttp`: classe abstrata base com `fetch()` nativo, Result pattern e métodos de conveniência (`get`, `post`, `put`, `delete`, `patch`)
- `ServiceHttpSecurity`: prevenção de path traversal, SSRF, CRLF injection, null bytes e prototype pollution em headers
- `ExceptionHttp`: exceções HTTP com factory methods (`unsafeEndpoint`, `failedUrlConstruction`, `failedSerialization`, `externalApiFailed`, `authFailed`, `timeout`)
- Suporte a timeout via `AbortController` com upper bound de 300s
- Validação de valores não-primitivos em query params e form body (rejeita objetos/arrays)
- Proteção contra vazamento de dados externos via `externalError` non-enumerable
- Campo `retriable` correto por factory method (apenas `externalApiFailed` e `timeout` são retriáveis)
- Subpath export `tyforge/http` no `package.json`
- Testes para `ServiceHttp`, `ServiceHttpSecurity` e `ExceptionHttp`
- Documentação do módulo HTTP

### Changed
- `IExternalError` agora exportada nos barrels (`http/index.ts` e `index.ts`)
- `IRequestOptions` renomeada para `TRequestOptions` — agora derivada via `Omit<IRequestParams, "endpoint" | "method" | "data">` (zero duplicação)
- `ExceptionHttp.authFailed(cause?)` agora aceita o erro original e o armazena via `Error.cause` (non-enumerable)

## [0.1.28] - 2026-03-28

### Added
- ESM output — `"type": "module"` in package.json, `module: "ES2022"` in tsconfig, tsdown as build tool
- Pre-commit system rewritten in TypeScript OOP (`src/pre-commit/`) — 7 checks (6 blocking + 1 confirmable)
- `CheckDeprecated` — blocks commit if any dependency is deprecated (uses `execFileSync`, deduplication)
- `CheckVersions` — pinned version enforcement, npm outdated/audit cross-reference, Docker Hub API version check, CSP workaround monitor
- `generate-csp.js` — post-build script extracts SHA-256 hashes of inline scripts, replaces `unsafe-inline` in nginx CSP
- Contributing docs: `pre-commit.md`, `seguranca-framework.md` — new pages documenting pre-commit architecture and framework security hardening
- `TypeGuard.isNumber()` — rejects `Infinity`/`-Infinity` with `Number.isFinite()` (matches `extractNumber()`)
- `ToolObjectTransform.flatten()` — `maxDepth` parameter (default 100) with negative value validation
- `ToolFileDiscovery.walkDirectory()` — skips symlinks to prevent directory traversal
- Batch processing limits: batchCreate max 1M items, worker max 100K per chunk, concurrency 1-16, workerTimeout 1s-300s
- `DANGEROUS_KEYS` filter in `batch-worker.ts` deserializeSchema (prototype pollution prevention)
- HSTS header in nginx.conf (server + location blocks)
- Gzip compression in nginx.conf
- `package.json` files excludes `dist/**/*.js.map` from npm package

### Changed
- **BREAKING:** Output format changed from CommonJS to ESM (`"type": "module"`)
- **BREAKING:** Build tool changed from `tsc && tsc-alias` to `tsdown`
- **BREAKING:** `uuid` updated from ^11 (CJS) to 13.0.0 (ESM-only, types included)
- **BREAKING:** `@types/uuid` removed (uuid v13 includes own types)
- TypeScript updated from 5.9.3 to 6.0.2
- React updated from 18.3.1 to 19.2.4
- Docusaurus updated from 3.8.1 to 3.9.2 (all packages aligned)
- Node Docker images updated to 24.14.1-alpine (8 CVEs fixed)
- Nginx Docker image updated to 1.28.3-alpine (9 CVEs fixed)
- All dependency versions pinned (no `^`, `~`, `>=` in any package.json)
- `serialize-javascript` vulnerability resolved via npm overrides (7.0.5)
- `.husky/pre-commit` reduced to 2 lines (`npx tsx src/pre-commit/index.ts`)
- All `execSync` in pre-commit replaced with `execFileSync` (command injection prevention)
- Worker threads: `removeAllListeners()` + `await terminate()` in finally, timeout rejects Promise
- `batch-worker.ts` imports reordered, `parentPort?.postMessage` → `port.postMessage`
- `SchemaBuilder.compile()` — `create<T>` and `assign<T>` with generics (removed `createUnknown`/`assignUnknown`)
- `TAssignUnknown` renamed to `TAssignFn`
- `file-discovery.tool.ts` — glob `?` now matches `[^/]` (not `/`)
- Docker: `USER nginx` (prod) and `USER node` (dev) — no longer runs as root
- Dockerfile smoke tests: `nginx -t` + `index.html` exists + CSP verification
- Contributing docs: `docker.md` rewritten, `desenvolvimento.md` updated with ESM/TS6/React19/pre-commit
- Removed numeric counts from all documentation (TypeFields, exceptions) to prevent staleness

### Fixed
- 0 npm vulnerabilities (root + docs)
- CSP `unsafe-inline` replaced with SHA-256 hashes for inline scripts (generated per build)
- Non-interactive terminal now blocks commit instead of auto-approving

## [0.1.27] - 2026-03-27

### Added
- `TLocaleRegion` type — strict union (`"us" | "br"`) for country business rules (replaces `TLocaleRules`)
- `TLocaleData` type — strict union (`"us" | "br"`) for API/persistence formatting
- `TFormatTarget` type — `"display" | "data"` parameter for `formatted(target?)` method
- `LOCALE_INTL_DISPLAY` and `LOCALE_INTL_DATA` — separate exhaustive Record maps from locale to BCP 47 Intl codes

### Changed
- **BREAKING:** `localeRules` renamed to `localeRegion` (`TLocaleRules` → `TLocaleRegion`)
- **BREAKING:** `TypeField.configure()` now accepts `localeRegion` and `localeData` (3 independent axes)
- `formatted(target?: TFormatTarget)` — accepts optional target parameter (`"display"` default, `"data"` for API/persistence)
- `formatNumber()` unified with `target` parameter — replaces separate `formatDataNumber()` method
- Documentation: all `dataFormatted()` references replaced with `formatted("data")`
- Documentation: all `localeRules` references replaced with `localeRegion`

## [0.1.26] - 2026-03-27

### Added
- `TLocaleDisplay` type — strict union (`"us" | "br"`) for formatting locale (controls `formatted()`, `formatNumber()`)
- `TLocaleRules` type — strict union (`"us" | "br"`) for validation locale (controls business rules in `validateRules()`)
- `LOCALE_INTL: Record<TLocaleDisplay, string>` — exhaustive map from locale to BCP 47 Intl codes
- `TypeField.assertNeverLocale()` — compile-time exhaustiveness guard for locale switches
- `TypeField.formatNumber()` — locale-aware number formatting in base class (used by FMoney, FCurrency, FInt, FFloat)
- Locale-aware `formatted()` in `FMoney`, `FCurrency`, `FFloat`, `FInt` — respects `localeDisplay`
- Contributing docs: `convencoes.md` — naming conventions, coding standards, prohibitions
- Contributing docs: `criando-type-fields.md` — complete guide for creating new TypeFields
- Contributing docs: `testes.md` — test runner, patterns, controlled exceptions
- `Intl.NumberFormat` cache in `formatNumber()` — ~50x faster than uncached `toLocaleString`

### Changed
- **BREAKING:** `TypeField.locale: string` replaced by `TypeField.localeDisplay: TLocaleDisplay` and `TypeField.localeRules: TLocaleRules`
- **BREAKING:** `TypeField.configure({ locale })` replaced by `TypeField.configure({ localeDisplay, localeRules })`
- **BREAKING:** Default locale changed from `"international"` to `"us"`
- `configure()` now uses `!== undefined` checks instead of truthy checks (prevents silent swallowing of falsy values)
- 5 locale-aware TypeFields (FBankCode, FBankBranch, FBankAccountNumber, FStateCode, FDocumentId) refactored to exhaustive switch on `TypeField.localeRules` with `assertNeverLocale()` default
- `FInt` descriptions translated from Portuguese to English
- Contributing docs: `desenvolvimento.md` rewritten with updated prerequisites, all commands, Docker, Husky hooks
- Contributing docs: `arquitetura.md` updated with 50+ TypeFields, current tool names, Application/Infrastructure in diagram
- Contributing docs: Portuguese accents fixed across all 5 existing files (~100+ corrections)
- `FFloat.formatted()` now respects `decimalPrecision` config (was truncating to 3 decimals)
- `FDocumentId` generic alphanumeric validation moved before locale switch (consistent with other TypeFields)
- README.md and README.pt-BR.md rewritten with 12 code examples, commercial sections (humans, AI, full-stack), and complete TypeField catalog
- Sidebar labels: Portuguese accents fixed, all categories default to collapsed
- Sidebar: added 3 new contributing pages (Convenções, Criando TypeFields, Testes)

### Fixed
- Adding a new locale to `TLocaleDisplay` or `TLocaleRules` now causes TypeScript compile errors at every location that needs locale-specific handling

## [0.1.25] - 2026-03-27

### Added
- Husky pre-commit hooks — shared across all contributors via `.husky/pre-commit`
- Pre-commit runs 5 checks: typecheck, tests, tyforge-lint, docs build (local), docs Docker build (production)
- `"prepare": "husky"` in package.json — hooks install automatically on `npm install`
- `SchemaBuilder.maxDepth` — configurable maximum schema nesting depth (default: 50, validated via getter/setter)
- CPF/CNPJ check digit validation (mod 11 algorithm) in `FDocumentCpf`, `FDocumentCnpj`, `FDocumentCpfOrCnpj`
- `FCurrency.formCreate()` and `FCurrency.formAssign()` — form input normalization for decimal currency
- `seguranca.md` — documentation page for security TypeFields

### Changed
- Replaced native `.git/hooks/pre-commit` with Husky (committed to git, shared across team)
- Worker timeout now configurable via `IBatchCreateOptions.workerTimeout` (default: 30s)
- PIX key validation: stricter email (`user@domain.tld`) and phone (`+digits 10-15`) format checks
- `FPassword` complexity documented as ASCII-only per NIST SP 800-63B
- `FTotpSecret` base32 regex fixed to reject scattered padding

### Fixed
- `batch-parallel.ts`: clearTimeout moved to finally block (prevents timer memory leak on rejection)
- `batch-parallel.ts`: worker results collected via indexed Map (prevents race condition)
- `batch-parallel.ts`: worker termination now properly awaited on error
- `TypeGuard.isEnumKey`: type guard added before `.toString()` — rejects non-string/non-number input (prevents type coercion bypass)
- User input removed from all ExceptionValidation error messages (prevents XSS when messages are rendered in HTML)

## [0.1.24] - 2026-03-27

### Changed
- `TypeField.applyMask()` changed to `protected static` — only accessible by subclasses via `formatted()`
- Document TypeFields now call `applyMask` via own class name instead of `TypeField.applyMask()`
- Removed standalone `mask.util.ts` — moved to base class
- nginx.conf: removed duplicate security headers (handled by host reverse proxy)
- Dockerfile.dev: added `COPY . .` for standalone builds
- Dockerfile: added `rm -rf node_modules` after build to reduce cache
- Sidebar: added Changelog and new TypeField categories (Moeda, Documentos, Bancário, PIX, Segurança, Enums)

## [0.1.23] - 2026-03-27

### Added
- `applyMask()` shared utility (`mask.util.ts`) for progressive document masking

### Fixed
- Portuguese error messages translated to English in `FInt`, `FPageNumber`, `FPageSize`
- `formatted()` return type aliases fixed in `FInt`, `FBoolean`, `FPageNumber`, `FPageSize`
- `applyMask` deduplicated — extracted from 3 document files to shared `mask.util.ts`
- Documentation: corrected Portuguese accents across all Docusaurus pages

## [0.1.22] - 2026-03-27

### Added
- `FMoney` TypeField — monetary values stored as integer cents (zero floating point)
- `FCurrency` TypeField — decimal convenience layer extending FMoney (accepts 10.50, stores 1050)
- `FIdentifier` TypeField — UUID base class for all ID types
- Money arithmetic: `add()`, `subtract()` (integer-safe, inherited by FCurrency)
- Money comparisons: `isZero()`, `isPositive()`, `isNegative()`, `isGreaterThan()`, `isLessThan()`, `isEqualTo()`
- Money factory: `FMoney.zero()`, `FMoney.fromDecimal()`, `toDecimal()`
- Banking TypeFields: `FBankCode`, `FBankBranch`, `FBankAccountNumber`, `FBankNsu`, `FBankE2eId`, `FEmvQrCodePayload`
- Identifier TypeFields: `FTransactionId`, `FDeviceId`, `FCorrelationId`, `FReconciliationId`, `FIdempotencyKey`, `FCertificateThumbprint` (extend FIdentifier)
- Document TypeFields: `FDocumentCpf`, `FDocumentCnpj`, `FDocumentCpfOrCnpj`, `FDocumentRg`, `FDocumentId`, `FDocumentType`, `FDocumentStateRegistration`, `FDocumentMunicipalRegistration`
- Security TypeFields: `FTotpCode`, `FTotpSecret`
- PIX TypeFields: `FPixKey`, `FPixKeyType` (with `OPixKeyType`)
- Enum TypeFields: `FPersonType`, `FGender`, `FMaritalStatus`, `FTransactionStatus`
- Other TypeFields: `FStateCode`, `FFloat`, `FBusinessName`
- TypeField locale system: `TypeField.configure({ locale: "br" })` for locale-aware validation
- Subpath exports in package.json: `tyforge/result`, `tyforge/type-fields`, `tyforge/exceptions`, `tyforge/schema`, `tyforge/tools`
- Dynamic `import()` for batch-parallel — fixes Metro bundler crash on React Native

### Fixed
- Metro/React Native: `node:worker_threads` no longer loaded at top level in any import chain
- `batchCreate()` with `concurrency > 1` silently falls back to sequential on browser/React Native

## [0.1.19] - 2026-03-27

### Added
- `browser` field in package.json — transparent Node.js/browser module substitution
- `batch-parallel.browser.ts` stub for browser/React Native environments
- `IParallelProcessor` interface, `IBatchCreateResult` type, `TAssignUnknown` type
- `createParallelProcessor()` factory function (replaces direct class export)
- `E` prefix convention for pure TypeScript `const enum` declarations

### Changed
- Batch parallel module refactored: dependency injection via `assignUnknown` parameter eliminates circular dependency with `schema-build.ts`
- `IBatchCreateError`, `IBatchCreateOptions`, `IBatchCreateResult` moved to `schema-types.ts` (single source of truth)
- Internal naming: `FieldKind` → `EFieldKind`, `CompiledField` → `ICompiledField`, `CompiledValidator` → `ICompiledValidator`
- `batchCreate()` with `concurrency > 1` falls back to sequential in browser (no error)

### Fixed
- Circular dependency between `schema-build.ts` and `batch-parallel.ts`
- Portuguese comments translated to English in `type-field.base.ts` and `schema-types.ts`
- Redundant `String()` wrapper in `batch-parallel.ts` worker result reconstruction

## [0.1.18] - 2026-03-26

### Added
- `TypeField.configure()` for optional validation level override
- `ToolObjectTransform` with `flatten()` and `unflatten()` methods
- `ToolCliParser`, `ToolFileDiscovery`, `ToolGit` generic tools
- `TypeGuard.extractBoolean()`, `extractArray()`, `extractNumber()`, `extractString()`, `isRecord()`, `isCallable()`
- Expose/redaction system: `toJSON(config, exposeLevel)` with `"public"`, `"private"`, `"redacted"` levels
- Lint CLI: `--init`, `--update`, `--uninstall` interactive setup
- Lint: `RuleRegistry`, `DisableCommentParser`, `IReporter`/`TextReporter`/`JsonReporter`
- Lint: hook managers (Husky, Lefthook, native git hooks)
- Next.js refactoring guide (`docs/guia-refatoracao-nextjs.md`)
- Documentation for tools, application layer, infrastructure, config

### Changed
- TypeField validation split into `validateType()` (static) + `validateRules()` (instance)
- `create<T>()` and `assign<T>()` now accept generic type for unknown input
- Removed `validateRaw()` — `create<unknown>()` replaces it
- Removed `normalize()` and `parseString()` from hot path
- Config decoupled from core lib — `TypeField` uses hardcoded defaults, no filesystem I/O on import
- Lint module restructured with OOP (Rule base class, RuleRegistry, Strategy pattern for reporters)
- `SchemaBuilder` reads validation levels from `TypeField.createLevel`/`TypeField.assignLevel`

### Fixed
- Nginx `port_in_redirect off` — prevents `:4200` in production redirects
- MDX parsing in type-guard.md — escaped comparison operators
- Prototype pollution guard in `ToolObjectTransform.unflatten()`
- JSON.parse wrapped in try-catch in all config loaders
- Sensitive TypeFields (FPassword, FBearer, FSignature, FPublicKeyPem) preserve whitespace

### Removed
- `validateRaw()` from all TypeFields
- `normalize()` from TypeField base
- `parseString()` from TypeField base
- Node.js tools from main barrel export (moved to direct imports)

## [0.1.10] - 2026-03-23

### Added
- Lint module with 10 rules (no-any, no-cast, no-non-null, no-ts-ignore, no-export-default, no-to-json-lowercase, no-new-type-field, no-magic-http-status, no-declare, no-satisfies-without-prefix)
- `batchCreate()` with optional worker thread parallelism
- `tyforge.config.json` global configuration
- `composeSchema()` for schema composition
- 15 canonical examples (01-15)
- Comprehensive test suite (246 tests)
- Benchmark suite (TyForge vs Zod) with Docker support

### Changed
- Package renamed from `@navegar-sistemas/tyforge` to `tyforge`
- DTOs split into `DtoReq` (request) and `DtoRes` (response)
- `IMapper` with `toDomainPaginated()` method
- `IRepositoryBase` with bulk operations and pagination

## [0.1.4] - 2026-03-20

### Added
- DDD checklist with 60 artifacts
- Complete test coverage for all examples
- Canonical naming conventions (F, T, I, O, Dto, DtoReq, DtoRes, Event, Exception, Repository, Mapper)

### Changed
- Schema builder hot path optimized
- Node.js engine bumped to >=24

## [0.1.0] - 2026-03-18

### Added
- TypeFields: FString, FEmail, FId, FInt, FBoolean, FJson, FDate (7 variants), FAppStatus, FHttpStatus, FBoolInt, FPageNumber, FPageSize, FBearer, FPassword, FApiKey, FPublicKeyPem, FSignature, FTraceId, FText, FDescription, FFullName, FIdReq
- SchemaBuilder with `compile()`, `create()`, `assign()` methods
- Result pattern: `ok()`, `err()`, `isSuccess()`, `isFailure()`, `map()`, `flatMap()`, `fold()`, `match()`, `all()`, `allSettled()`, `toPromise()`, `OK_TRUE`, `OK_FALSE`
- Domain models: Entity, ValueObject, Aggregate, DomainEvent, Dto
- Application: UseCase, IMapper, CQRS interfaces, Saga
- Infrastructure: IRepositoryBase, IRepositoryRead, Paginated, IUnitOfWork
- Exceptions: 18 types following RFC 7807
- Docusaurus documentation site
