# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

Full history at [docs/CHANGELOG](docs/docs/guia/CHANGELOG.md).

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
