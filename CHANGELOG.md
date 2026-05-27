# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Full history at [docs/CHANGELOG](docs/docs/guia/CHANGELOG.md).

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

