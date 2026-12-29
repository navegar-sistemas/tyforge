---
title: GraphQL Client
sidebar_position: 1
---

# GraphQL Client

O pacote `@tyforge/graphql` fornece uma classe base abstrata `ServiceGraphQL` para construir clientes GraphQL type-safe com integração nativa ao Result pattern. Toda operação retorna `Result<T, Exceptions>` — nunca lança exceções.

## Conceito

`ServiceGraphQL` é uma classe abstrata que encapsula o `graphql-request` com:

- Bloqueio automático de introspection queries
- Sanitização recursiva de variables contra prototype pollution
- Validação HTTPS no endpoint via `FUrlOrigin` (aceita localhost em desenvolvimento)
- Timeout configurável via `AbortController`
- Autenticação plugável via método abstrato
- Métodos de conveniência (`query`, `mutation`)
- Detecção automática de `UNAUTHENTICATED` via `extensions.code` ou `message`
- Extração automática de `operationName` do document GraphQL
- Retorno sempre via Result pattern — sem try/catch no código consumidor

## Criando um cliente GraphQL

```bash
npm install tyforge @tyforge/graphql
```

Para usar, crie uma classe concreta que estenda `ServiceGraphQL` e implemente `_classInfo`, `endpoint` e `getAuthHeaders()`. Os parâmetros de cada operação são validados por um `DtoGraphQLRequest`:

```typescript
import { DtoGraphQLRequest, ServiceGraphQL, ExceptionGraphQL } from "@tyforge/graphql";
import { ok, err, isFailure } from "tyforge/result";
import { FString, FUrlOrigin } from "tyforge/type-fields";
import type { TGraphQLResult } from "@tyforge/graphql";
import type { Result } from "tyforge/result";
import type { Exceptions } from "tyforge/exceptions";

class PaymentGraphQLClient extends ServiceGraphQL {
  protected readonly _classInfo = { name: "PaymentGraphQLClient", version: "1.0.0", description: "Payment gateway GraphQL client" };
  readonly endpoint = FUrlOrigin.createOrThrow("https://api.gateway.com/graphql");

  protected async getAuthHeaders(): Promise<Result<Record<string, FString>, Exceptions>> {
    const token = await this.fetchToken();
    if (!token) return err(ExceptionGraphQL.unauthorized());
    const authorization = FString.create(`Bearer ${token}`, "Authorization");
    if (isFailure(authorization)) return authorization;
    return ok({ Authorization: authorization.value });
  }

  private async fetchToken(): Promise<string | null> {
    // lógica de obtenção do token
    return "my-api-token";
  }

  async getCharges(): TGraphQLResult<unknown> {
    const dto = DtoGraphQLRequest.create({
      query: `query GetCharges { charges { id amount status } }`,
      authenticated: true,
    });
    if (isFailure(dto)) return dto;
    return this.query(dto.value);
  }

  async createCharge(amount: number, description: string): TGraphQLResult<unknown> {
    const dto = DtoGraphQLRequest.create({
      query: `mutation CreateCharge($amount: Int!, $description: String!) {
        createCharge(amount: $amount, description: $description) { id status }
      }`,
      variables: { amount, description },
      authenticated: true,
    });
    if (isFailure(dto)) return dto;
    return this.mutation(dto.value);
  }
}
```

Os headers usam `FString`, que aceita até 255 caracteres. Um token maior que isso (comum em JWT) é rejeitado.

## Métodos

`ServiceGraphQL` fornece dois métodos `protected`, que só podem ser chamados dentro da classe concreta:

| Método | Assinatura | Descrição |
|--------|-----------|-----------|
| `query` | `query(dto: DtoGraphQLRequest)` | Executa uma query GraphQL |
| `mutation` | `mutation(dto: DtoGraphQLRequest)` | Executa uma mutation GraphQL |

Ambos retornam `TGraphQLResult<unknown>`, que é `Promise<Result<unknown, Exceptions>>`.

## Tipos

### DtoGraphQLRequest

DTO que valida os parâmetros da operação. `DtoGraphQLRequest.create()` recebe valores primitivos e retorna `Result<DtoGraphQLRequest, Exceptions>`:

| Campo | TypeField | Obrigatório | Descrição |
|-------|-----------|-------------|-----------|
| `query` | `FGraphQLDocument` | Sim | Document GraphQL, com até 100000 caracteres |
| `variables` | `FJson` | Não | Variáveis da operação |
| `operationName` | `FGraphQLOperationName` | Não | Nome da operação (extraído automaticamente se omitido) |
| `headers` | mapa de `FString` | Não | Headers adicionais |
| `authenticated` | `FBoolean` | Não | Se `true`, chama `getAuthHeaders()` |
| `timeout` | `FInt` | Não | Timeout em milissegundos (de 1 a 300000) |
| `fetchPolicy` | `FFetchPolicy` | Não | Política de cache. É validada, mas ainda não altera a requisição |

### IGraphQLRequest

Formato dos parâmetros de uma requisição GraphQL, já como TypeFields:

```typescript
interface IGraphQLRequest {
  query: FGraphQLDocument;
  variables?: FJson;
  operationName?: FGraphQLOperationName;
  headers?: Record<string, FString>;
  authenticated?: FBoolean;
  timeout?: FInt;
  fetchPolicy?: FFetchPolicy;
}
```

### TGraphQLRequestOptions

Os campos de `IGraphQLRequest` sem `query` e `variables`:

```typescript
type TGraphQLRequestOptions = {
  operationName?: FGraphQLOperationName;
  headers?: Record<string, FString>;
  authenticated?: FBoolean;
  timeout?: FInt;
  fetchPolicy?: FFetchPolicy;
};
```

### IGraphQLError

Erro GraphQL padronizado conforme a especificação:

```typescript
interface IGraphQLError {
  message: string;                                           // mensagem de erro
  locations?: ReadonlyArray<{ line: number; column: number }>; // posição no document
  path?: ReadonlyArray<string | number>;                     // caminho no resultado
  extensions?: Record<string, unknown>;                      // metadados (ex: code)
}
```

### IGraphQLResponse

Resposta GraphQL padronizada:

```typescript
interface IGraphQLResponse<TData> {
  data: TData;                  // dados retornados
  errors?: IGraphQLError[];     // erros parciais ou totais
}
```

### TGraphQLResult

Type alias para o retorno de todas as operações:

```typescript
type TGraphQLResult<T> = Promise<Result<T, Exceptions>>;
```

### TFetchPolicy

Valores aceitos pelo `FFetchPolicy` (exportado por `tyforge`):

```typescript
type TFetchPolicy = "network-only" | "cache-first" | "no-cache";
```

## Timeout

O timeout é configurável por operação via o campo `timeout` em milissegundos. Internamente usa `AbortController` para cancelar a requisição se o tempo exceder o limite.

- Valores aceitos: de 1 a 300000ms (5 minutos). Fora dessa faixa, retorna `ExceptionGraphQL.invalidParams()` sem fazer a requisição
- Valores decimais são rejeitados pelo `DtoGraphQLRequest.create()`
- Sem `timeout`, nenhum limite é aplicado
- Se o timeout for atingido, retorna `ExceptionGraphQL.timeout()` com status `504 Gateway Timeout`

```typescript
// Query com timeout de 10 segundos
const dto = DtoGraphQLRequest.create({
  query: `query GetCharges { charges { id amount status } }`,
  timeout: 10000,
});
// Se estourar, result.error.code é "GRAPHQL_TIMEOUT"
```

## Segurança

`ServiceGraphQLSecurity` é uma classe utilitária que protege contra ataques comuns em clientes GraphQL. Toda operação passa por validação antes de ser enviada. A validação do endpoint fica no TypeField `FUrlOrigin`.

### Proteções implementadas

| Ataque | Proteção |
|--------|----------|
| **Introspection** | Bloqueia queries contendo `__schema` ou `__type` |
| **Prototype pollution** | Sanitização recursiva de variables — remove chaves `__proto__`, `constructor`, `prototype` de objetos e arrays aninhados, até 50 níveis de profundidade |
| **HTTPS validation** | `FUrlOrigin` rejeita endpoints que não sejam HTTPS (aceita `localhost` e `127.0.0.1` para desenvolvimento) e IPs privados |
| **Header injection** | Headers sanitizados via `ToolHeaderSecurity.sanitizeHeaders()` |
| **SSRF por redirecionamento** | Redirecionamentos não são seguidos: a requisição falha |
| **DNS rebinding** | Opcional: `validateEndpointDns()` aceita qualquer host por padrão. Sobrescreva-o com `ToolNetworkSecurity.resolveAndValidate()`, de `tyforge/tools/network-security` |

### Métodos de ServiceGraphQLSecurity

| Método | Assinatura | Descrição |
|--------|-----------|-----------|
| `isIntrospectionQuery` | `(query: FGraphQLDocument) => boolean` | Detecta `__schema` ou `__type` no document |
| `sanitizeVariables` | `(variables: Record<string, unknown>) => Result<Record<string, unknown>, Exceptions>` | Remove chaves perigosas recursivamente. Acima de 50 níveis, retorna `ExceptionGraphQL.invalidParams()` |

### Exemplo de rejeição

```typescript
import { ServiceGraphQLSecurity } from "@tyforge/graphql";
import { FGraphQLDocument, FUrlOrigin } from "tyforge/type-fields";

// Introspection — bloqueada
ServiceGraphQLSecurity.isIntrospectionQuery(
  FGraphQLDocument.createOrThrow("{ __schema { types { name } } }"),
);
// true — a query será rejeitada automaticamente

// Prototype pollution — sanitizada
const sanitized = ServiceGraphQLSecurity.sanitizeVariables({
  name: "valid",
  __proto__: { admin: true },
  nested: { constructor: "evil", safe: "ok" },
});
// isSuccess(sanitized) === true
// sanitized.value: { name: "valid", nested: { safe: "ok" } }

// Endpoint inseguro — rejeitado
FUrlOrigin.create("http://api.evil.com/graphql").success;
// false

// Localhost — aceito (desenvolvimento)
FUrlOrigin.create("http://localhost:4000/graphql").success;
// true

// HTTPS — aceito
FUrlOrigin.create("https://api.gateway.com/graphql").success;
// true
```

## ExceptionGraphQL

`ExceptionGraphQL` estende `Exceptions` (RFC 7807) e fornece factory methods estáticos para cada cenário de erro. Os campos `graphqlErrors` e `operationName` são non-enumerable (não aparecem em `JSON.stringify`).

| Factory Method | Código | Status HTTP | Retriável | Quando |
|---------------|--------|-------------|-----------|--------|
| `queryFailed(operationName, errors)` | `GRAPHQL_QUERY_FAILED` | 502 Bad Gateway | Não | Query retornou erros |
| `mutationFailed(operationName, errors)` | `GRAPHQL_MUTATION_FAILED` | 502 Bad Gateway | Não | Mutation retornou erros |
| `networkError(cause?)` | `GRAPHQL_NETWORK_ERROR` | 502 Bad Gateway | Sim | Endpoint GraphQL inalcançável, erro 5xx sem `errors` ou `validateEndpointDns()` retornou `false` |
| `unauthorized(cause?)` | `GRAPHQL_UNAUTHORIZED` | 401 Unauthorized | Não | `getAuthHeaders()` falhou (erro original em `error.cause`) ou servidor retornou `UNAUTHENTICATED` |
| `timeout(operationName)` | `GRAPHQL_TIMEOUT` | 504 Gateway Timeout | Sim | Timeout atingido |
| `invalidResponse(operationName)` | `GRAPHQL_INVALID_RESPONSE` | 502 Bad Gateway | Não | Resposta sem `data` e sem `errors` |
| `invalidParams(detail)` | `GRAPHQL_INVALID_PARAMS` | 400 Bad Request | Não | `timeout` fora da faixa ou variables aninhadas demais |
| `unsafeQuery()` | `GRAPHQL_UNSAFE_QUERY` | 400 Bad Request | Não | Introspection query detectada |

O campo `retriable` indica se a operação pode ser tentada novamente. `networkError` e `timeout` são retriáveis por padrão.

Quando `queryFailed` ou `mutationFailed` são usados, os erros GraphQL originais ficam acessíveis via `graphqlErrors` (non-enumerable):

```typescript
import { ExceptionGraphQL } from "@tyforge/graphql";
import { isFailure } from "tyforge/result";

const client = new PaymentGraphQLClient();
const result = await client.createCharge(5000, "Pedido #123");

if (isFailure(result) && result.error instanceof ExceptionGraphQL) {
  const error = result.error;
  // error.status          → 502
  // error.code            → "GRAPHQL_MUTATION_FAILED"
  // error.retriable       → false
  // error.graphqlErrors   → [{ message: "...", extensions: { code: "..." } }]
  // error.operationName   → "CreateCharge"
}
```

## Detecção automática de UNAUTHENTICATED

O `ServiceGraphQL` detecta automaticamente erros de autenticação nos erros retornados pelo servidor GraphQL. Se qualquer erro na resposta contiver:

- `extensions.code === "UNAUTHENTICATED"`, ou
- `message === "UNAUTHENTICATED"`

A operação retorna `ExceptionGraphQL.unauthorized()` com status `401` em vez de propagar os erros individuais. Isso permite tratamento uniforme de autenticação expirada.

## Extração automática de operationName

O `operationName` é extraído automaticamente do document GraphQL via regex quando não fornecido explicitamente no DTO. Ele identifica a operação nas exceções:

```typescript
// operationName extraído automaticamente: "GetUsers"
DtoGraphQLRequest.create({ query: `query GetUsers { users { id name } }` });

// operationName extraído automaticamente: "CreateUser"
DtoGraphQLRequest.create({
  query: `mutation CreateUser($name: String!) { createUser(name: $name) { id } }`,
  variables: { name: "Maria" },
});

// operationName fornecido explicitamente
DtoGraphQLRequest.create({ query: `{ users { id } }`, operationName: "AnonymousQuery" });
```

Sem nome no document e sem `operationName`, o valor é `"Anonymous"`. O `operationName` do DTO não é enviado ao servidor: a requisição leva o nome escrito no document.

## Integração com Result pattern

Toda operação GraphQL retorna `Result` — o código consumidor nunca precisa de try/catch:

```typescript
import { isSuccess, isFailure } from "tyforge/result";

const client = new PaymentGraphQLClient();
const result = await client.createCharge(5000, "Pedido #123");

if (isSuccess(result)) {
  const data = result.value;
  console.log("Charge created:", data);
}

if (isFailure(result)) {
  const error = result.error;
  if (error.retriable) {
    // pode tentar novamente
  }
}
```

## Pontos de extensão

A classe `ServiceGraphQL` foi projetada para ser estendida. Além de `_classInfo`, `endpoint` e `getAuthHeaders()`, o código consumidor pode:

- Adicionar métodos tipados para cada operação (queries e mutations)
- Combinar com `IRetryPolicy` e `ICircuitBreaker` da camada de infraestrutura
- Criar wrappers com retry automático baseado no campo `retriable`

```typescript
import { DtoGraphQLRequest, ServiceGraphQL } from "@tyforge/graphql";
import { isFailure, isSuccess, ok } from "tyforge/result";
import { FString, FUrlOrigin } from "tyforge/type-fields";
import type { TGraphQLResult } from "@tyforge/graphql";

class ResilientGraphQLClient extends ServiceGraphQL {
  protected readonly _classInfo = { name: "ResilientGraphQLClient", version: "1.0.0", description: "GraphQL client with retry" };
  readonly endpoint = FUrlOrigin.createOrThrow("https://api.example.com/graphql");

  protected async getAuthHeaders() {
    return ok({ "X-Api-Key": FString.createOrThrow("secret") });
  }

  async getUsers(): TGraphQLResult<unknown> {
    const dto = DtoGraphQLRequest.create({
      query: `query GetUsers { users { id name email } }`,
      authenticated: true,
    });
    if (isFailure(dto)) return dto;

    let lastResult = await this.query(dto.value);

    // Retry se retriable
    for (let attempt = 0; attempt < 2; attempt++) {
      if (isSuccess(lastResult)) return lastResult;
      if (!lastResult.error.retriable) return lastResult;
      lastResult = await this.query(dto.value);
    }
    return lastResult;
  }
}
```
