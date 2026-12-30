---
title: Arquitetura
sidebar_position: 1
---

import MermaidDiagram from '@site/src/components/MermaidDiagram';

# Visão Geral da Arquitetura

O TyForge é organizado em camadas. Cada módulo superior usa os módulos abaixo dele, o que dá isolamento e testabilidade. O diagrama mostra o sentido principal das dependências; as poucas referências no sentido contrário estão listadas logo depois dele.

O repositório é um monorepo npm. Esta página descreve o pacote principal, `packages/tyforge`. Os demais pacotes são `@tyforge/http`, `@tyforge/graphql`, `@tyforge/websocket` (clientes de serviço) e `@tyforge/guard` (o linter).

## Diagrama de dependências

<MermaidDiagram chart={`
graph TD
  Result["Result Pattern<br/><i>toPromise usa ExceptionUnexpected</i>"]
  Exceptions["Exceptions<br/><i>depende de HTTP constants</i>"]
  Tools["Tools<br/><i>TypeGuard, ToolObjectTransform, ToolCliParser</i>"]
  TypeFields["Type Fields<br/><i>depende de Result, Exceptions, TypeGuard</i>"]
  Schema["Schema Builder<br/><i>depende de TypeFields, Result, Exceptions</i>"]
  DomainModels["Domain Models<br/><i>depende de TypeFields, Result, Schema</i>"]
  Domain["Domain<br/><i>Specification, Repository, IPolicy, IFactory e outros</i>"]
  Application["Application<br/><i>UseCase, IMapper, CQRS e outros</i>"]
  Infrastructure["Infrastructure<br/><i>IUnitOfWork, IOutbox, ServiceBase e outros</i>"]

  Exceptions --> Result
  Exceptions --> Tools
  Result --> Tools
  Result --> TypeFields
  Result --> Schema
  Result --> DomainModels
  Result --> Domain
  Result --> Application
  Result --> Infrastructure
  Exceptions --> TypeFields
  Exceptions --> Schema
  Exceptions --> DomainModels
  Exceptions --> Domain
  Exceptions --> Application
  Exceptions --> Infrastructure
  Tools --> TypeFields
  Tools --> Schema
  Tools --> DomainModels
  TypeFields --> Schema
  TypeFields --> DomainModels
  TypeFields --> Domain
  TypeFields --> Application
  TypeFields --> Infrastructure
  Schema --> DomainModels
  DomainModels --> Domain
  DomainModels --> Application
  DomainModels --> Infrastructure
  Schema --> Application
`} />

### Direção das dependências

No diagrama, `A --> B` significa que B usa A.

- **Result** é a camada base. A única dependência interna é `ExceptionUnexpected`, usada por `toPromise()`.
- **Exceptions** depende das constantes HTTP e do tipo `THttpStatus`.
- **Tools** (TypeGuard, ToolObjectTransform, ToolCliParser, ToolFileDiscovery, ToolGit e outros) são utilitários usados em várias camadas.
- **Type Fields** consome Result, Exceptions e TypeGuard para validar e encapsular valores primitivos.
- **Schema Builder** orquestra TypeFields, Result e Exceptions para compilar e executar validações.
- **Domain Models** utiliza TypeFields e Result para construir Entity, ValueObject, Aggregate e Dto, e os níveis de `expose` do Schema para serializar.
- **Domain** define os contratos de domínio: `Specification`, `Repository`, `RepositoryRead`, `RepositoryWrite`, `IPolicy`, `IFactory` e outros.
- **Application** contém UseCase, IMapper, CQRS, Saga e eventos de integração, orquestrando Domain Models para os casos de uso da aplicação.
- **Infrastructure** define `ServiceBase` e as interfaces de Unit of Work, outbox, retry, circuit breaker e auditoria. Repositórios ficam em Domain Models e Domain; paginação fica em `common/`.

Referências no sentido contrário: `schema/` usa os tipos `Entity` e `IEntityProps`, e o worker do batch usa `ClassDomainModels`; `RepositoryCrud`, em `domain-models/`, estende `Repository`, de `domain/`.

## Princípios de arquitetura

### Result over throw

Toda falha esperada volta em um `Result<T, E>`. No framework, `throw` fica restrito a dois casos:

- **`createOrThrow()`**, para valores fixos no código ou já validados.
- **Erro de programação**, que não é um dado inválido: schema mal definido, `maxDepth` inválido, lote acima do limite do `batchCreate()` ou `_classInfo` ausente.

O código que consome o TyForge segue o mesmo padrão, inclusive nos UseCases. Lá, `throw` é uma flexibilização pontual, registrada em ADR. Veja [Flexibilizações e ADR](/guia/flexibilizacoes).

```typescript
// Padrão — retorna Result
const result = FEmail.create("usuario@email.com");

// Valor fixo no código — lança exceção se falhar
const email = FEmail.createOrThrow("usuario@email.com");
```

### Imutabilidade

Singletons como `OK_TRUE` são congelados com `Object.freeze()` para evitar mutação acidental e eliminar alocações desnecessárias no hot path de validação.

```typescript
export const OK_TRUE: Result<true, never> = Object.freeze({
  success: true as const,
  value: true,
});
```

### Lazy stack traces

O texto do stack trace de uma exceção só é formatado quando a propriedade `.stack` é acessada pela primeira vez. No Node.js, o V8 guarda os frames quando a exceção é criada e adia só a formatação, o que reduz o custo em cenários onde o stack não é lido (ex.: validações em massa).

### Compilação de schemas

O `SchemaBuilder.compile()` gera um validador que analisa o schema uma única vez, na primeira validação. As chamadas seguintes a `.create()` e `.assign()` executam a validação sem re-analisar a estrutura do schema.

```typescript
// Cria o validador uma vez
const validator = SchemaBuilder.compile(userSchema);

// Executa N vezes sem re-compilação
const r1 = validator.create(data1);
const r2 = validator.create(data2);
```

### Composição

TypeFields se compõem em Entities, que se compõem em Aggregates. Cada nível reutiliza a validação da camada inferior via Result, formando uma cadeia de validação composicional.

## Estrutura do código-fonte

```
packages/tyforge/src/
  result/          — Result<T, E>, ok(), err(), map, flatMap, fold, match, all, allSettled
  exceptions/      — Tipos de exceção RFC 7807
  type-fields/     — TypeField<TPrimitive, TFormatted> em _base/ e implementações por categoria
  schema/          — SchemaBuilder.compile() e tipos de inferência
  domain-models/   — Entity, ValueObject, Aggregate, Dto, DomainEvent, RepositoryCrud
  domain/          — Specification, Repository, IPolicy, IFactory
  application/     — UseCase, IMapper, CQRS, Saga
  infrastructure/  — IUnitOfWork, IOutbox, ServiceBase
  common/          — Paginated, IPaginationParams, Optional, ILogger
  constants/       — OHttpStatus
  tools/           — TypeGuard, ToolObjectTransform, ToolCliParser, ToolFileDiscovery, ToolGit
  config/          — loadTyForgeConfig(), ITyForgeConfig
  catalog/         — comando tyforge-catalog, que gera o catálogo de TypeFields
  pre-commit/      — checks executados pelo hook do Husky
  index.ts         — re-exportações públicas
```

### Descrição dos diretórios

| Diretório | Responsabilidade |
|-----------|-----------------|
| `result/` | Tipo `Result<T, E>` e funções utilitárias (`ok`, `err`, `isSuccess`, `isFailure`, `map`, `flatMap`, `fold`, `match`, `getOrElse`, `orElse`, `all`, `allSettled`, `toPromise`) |
| `exceptions/` | Tipos de exceção baseados em RFC 7807 (`ExceptionValidation`, `ExceptionBusiness`, `ExceptionNotFound`, `ExceptionDb`, `ExceptionAuth`, `ExceptionUnexpected` e outros) |
| `type-fields/` | Classe base `TypeField<TPrimitive, TFormatted>` em `_base/` e implementações concretas em uma pasta por categoria (`primitive/`, `identity/`, `banking/`, `document/` etc.), como `FString`, `FEmail`, `FId`, `FInt`, `FBoolean`, `FDate*`, `FMoney`, `FPassword`, `FPixKey` e `FDocumentCpf` |
| `schema/` | `SchemaBuilder` com método `compile()`, `composeSchema()`, tipos de inferência `InferJson` e `InferProps`, batch processing |
| `domain-models/` | Classes base `Entity`, `ValueObject`, `Aggregate` (com domain events), `Dto`, `DtoReq`, `DtoRes`, `DomainEvent`, `DomainEventDispatcher` e `RepositoryCrud<T>`, com `findAll(params?: IPaginationParams)` retornando `Paginated<T>` |
| `domain/` | `Specification`, `Repository`, `RepositoryRead`, `RepositoryWrite`, `IPolicy`, `IFactory`, `IDomainService`, `ISoftDeletable`, `IVersioned` |
| `application/` | `UseCase` (recebe Dto, retorna `Result` com domain model), `IMapper` (conversão Domain/Persistência), CQRS, `Saga`, `IntegrationEvent`, `IEventBus` e outros |
| `infrastructure/` | `ServiceBase`, `IUnitOfWork`, `IOutbox`, `IRetryPolicy`, `ICircuitBreaker`, `IAuditLog`, `IIdempotencyKey`, `ICorrelationContext` |
| `common/` | `Paginated`, `IPaginationParams`, `Optional`, `ILogger`, `IDateTimeProvider` |
| `constants/` | `OHttpStatus` |
| `tools/` | Utilitários: `TypeGuard` (verificações de tipo), `ToolObjectTransform` (flatten/unflatten de objetos), `ToolCliParser` (parsing de argumentos CLI), `ToolParse` e `ToolFormattingDateISO8601` (datas), `ToolHeaderSecurity` e `ToolNetworkSecurity` (rede). `ToolFileDiscovery` (busca de arquivos por extensão) e `ToolGit` (operações git) são internos |
| `config/` | Sistema de configuração global: `loadTyForgeConfig()`, `ITyForgeConfig`, `tyforge.config.json` |
| `catalog/` | Comando `tyforge-catalog`, que lê os arquivos `*.typefield.ts` e gera o JSON do catálogo. Ver [Catálogo](/guia/type-fields/catalogo) |
| `pre-commit/` | Checks do hook de pre-commit. Ver [Pre-commit](./pre-commit.md) |

O linter de padrões (`tyforge-guard`, `RuleRegistry`, regras e reporters) fica em outro pacote, `packages/guard`. Ver [Linter](./lint.md).

## Build

```bash
npm run build
```

Na raiz do monorepo, o comando faz o build de cada pacote, nesta ordem: `tyforge`, `http`, `graphql`, `websocket` e `guard`. Em cada um ele executa:

1. **tsdown** — compila TypeScript para JavaScript (ESM, ES2022) com declaration maps e resolve os path aliases `@tyforge/*` automaticamente.
2. **tyforge-catalog** (só no pacote `tyforge`) — gera `dist/type-fields/catalog.json` a partir dos arquivos `*.typefield.ts`. Se um TypeField não puder ser lido, o build falha.

### Path aliases

Os aliases são definidos em `packages/tyforge/tsconfig.json`:

```json
{
  "compilerOptions": {
    "paths": {
      "@tyforge/*": ["./src/*"]
    }
  }
}
```

Durante o desenvolvimento, `@tyforge/result` resolve para `src/result`. No build, tsdown resolve path aliases automaticamente para caminhos relativos (`./result`). Os outros pacotes não usam o alias: importam de `tyforge` e seus subpaths.

### Output

| Propriedade | Valor |
|-------------|-------|
| Formato | ESM |
| Target | ES2022 |
| Diretório | `dist/` |
| Declarations | `.d.ts` com declaration maps |
| Source maps | `.js.map` gerados em `dist/`, fora do pacote `tyforge` publicado no npm |
