---
title: HTTP Client
sidebar_position: 1
---

# HTTP Client

O pacote `@tyforge/http` fornece uma classe base abstrata `ServiceHttp` para construir clientes HTTP type-safe com integração nativa ao Result pattern. Toda requisição retorna `Result<IHttpResponse<T>, Exceptions>` — nunca lança exceções.

## Conceito

`ServiceHttp` é uma classe abstrata que encapsula `fetch` com:

- Validação de segurança automática em URLs e headers
- Serialização de body (JSON e form-urlencoded)
- Timeout configurável via `AbortController`
- Autenticação plugável via método abstrato
- Métodos de conveniência (`get`, `post`, `put`, `delete`, `patch`)
- Retorno sempre via Result pattern — sem try/catch no código consumidor

## Criando um cliente HTTP

```bash
npm install tyforge @tyforge/http
```

Para usar, crie uma classe concreta que estenda `ServiceHttp` e implemente `_classInfo`, `endpoint` e `getAuthHeaders()`:

```typescript
import { ServiceHttp, ExceptionHttp } from "@tyforge/http";
import { ok, err, isFailure } from "tyforge/result";
import { FBoolean, FString, FUrlOrigin, FUrlPath } from "tyforge/type-fields";
import type { THttpResult } from "@tyforge/http";
import type { Result } from "tyforge/result";
import type { Exceptions } from "tyforge/exceptions";

class PaymentGatewayClient extends ServiceHttp {
  protected readonly _classInfo = { name: "PaymentGatewayClient", version: "1.0.0", description: "Payment gateway HTTP client" };
  readonly endpoint = FUrlOrigin.createOrThrow("https://api.gateway.com/v1");

  protected async getAuthHeaders(): Promise<Result<Record<string, FString>, Exceptions>> {
    const token = await this.fetchToken();
    if (!token) return err(ExceptionHttp.authFailed());
    const authorization = FString.create(`Bearer ${token}`, "Authorization");
    if (isFailure(authorization)) return authorization;
    return ok({ Authorization: authorization.value });
  }

  private async fetchToken(): Promise<string | null> {
    // lógica de obtenção do token
    return "my-api-token";
  }

  async createCharge(amount: number, description: string): THttpResult<unknown> {
    return this.post(
      FUrlPath.createOrThrow("/charges"),
      { amount, description },
      { authenticated: FBoolean.createOrThrow(true) },
    );
  }

  async getCharge(chargeId: string): THttpResult<unknown> {
    const path = FUrlPath.create(`/charges/${chargeId}`);
    if (isFailure(path)) return path;
    return this.get(path.value, undefined, {
      authenticated: FBoolean.createOrThrow(true),
    });
  }

  async cancelCharge(chargeId: string): THttpResult<unknown> {
    const path = FUrlPath.create(`/charges/${chargeId}`);
    if (isFailure(path)) return path;
    return this.delete(path.value, undefined, {
      authenticated: FBoolean.createOrThrow(true),
    });
  }
}
```

O exemplo usa `createOrThrow()` só em valores fixos no código. Os que vêm de fora, como o `chargeId` e o token, passam por `create()`, e o erro volta no `Result`.

Os headers usam `FString`, que aceita até 255 caracteres. Um token maior que isso (comum em JWT) é rejeitado.

## Métodos de conveniência

`ServiceHttp` fornece cinco métodos `protected` que delegam para `request()`, também `protected`. Eles só podem ser chamados dentro da classe concreta, que expõe os próprios métodos públicos. O `endpoint` é um `FUrlPath`:

| Método | Assinatura | Descrição |
|--------|-----------|-----------|
| `get` | `get<D>(endpoint, data?, options?)` | Requisição GET. `data` é convertido em query params |
| `post` | `post<D>(endpoint, data, options?)` | Requisição POST com body |
| `put` | `put<D>(endpoint, data, options?)` | Requisição PUT com body |
| `delete` | `delete<D>(endpoint, data?, options?)` | Requisição DELETE |
| `patch` | `patch<D>(endpoint, data, options?)` | Requisição PATCH com body |

Todos retornam `THttpResult<unknown>`, que é `Promise<Result<IHttpResponse<unknown>, Exceptions>>`.

## Tipos

### IRequestParams

Parâmetros completos para uma requisição:

```typescript
interface IRequestParams<TData = unknown> {
  endpoint: FUrlPath;          // caminho relativo ao endpoint base
  method: FHttpMethod;         // "GET", "POST", "PUT", "DELETE" ou "PATCH"
  data?: TData;                // query params (GET) ou body (demais métodos)
  format?: FHttpFormat;        // "json" (default) ou "form"
  headers?: Record<string, FString>;  // headers adicionais
  authenticated?: FBoolean;    // se true, chama getAuthHeaders()
  timeout?: FInt;              // timeout em milissegundos (de 1 a 300000)
}
```

### TRequestOptions

Opções dos métodos de conveniência — as mesmas de `IRequestParams`, sem `endpoint`, `method` e `data` (já passados como argumentos):

```typescript
type TRequestOptions = {
  format?: FHttpFormat;
  headers?: Record<string, FString>;
  authenticated?: FBoolean;
  timeout?: FInt;
};
```

### IHttpResponse

Resposta HTTP padronizada:

```typescript
interface IHttpResponse<T> {
  status: FInt;                // código HTTP de sucesso (200, 201, etc.)
  data: T;                     // body parseado (JSON ou texto)
  headers: Record<string, FString>;  // headers da resposta
}
```

Uma resposta fora da faixa 2xx não vira `IHttpResponse`: ela retorna `ExceptionHttp.externalApiFailed()`.

### THttpResult

Type alias para o retorno de todas as requisições:

```typescript
type THttpResult<T> = Promise<Result<IHttpResponse<T>, Exceptions>>;
```

## Timeout

O timeout é configurável por requisição via o campo `timeout` em milissegundos. Internamente usa `AbortController` para cancelar a requisição se o tempo exceder o limite.

- Valores aceitos: de 1 a 300000ms (5 minutos). Fora dessa faixa, retorna `ExceptionHttp.invalidParams()` sem fazer a requisição
- Sem `timeout`, nenhum limite é aplicado
- Se o timeout for atingido, retorna `ExceptionHttp.timeout()` com status `504 Gateway Timeout`

```typescript
import { ServiceHttp } from "@tyforge/http";
import { FInt, FUrlPath } from "tyforge/type-fields";
import type { THttpResult } from "@tyforge/http";

abstract class ReportsClient extends ServiceHttp {
  // Timeout de 10 segundos. Se estourar, result.error.code é "REQUEST_TIMEOUT"
  async getReport(): THttpResult<unknown> {
    return this.get(FUrlPath.createOrThrow("/slow-endpoint"), undefined, {
      timeout: FInt.createOrThrow(10000),
    });
  }
}
```

## Serialização

### JSON (default)

Quando `format` é `"json"` (ou omitido), o body é serializado via `JSON.stringify()` e o `Content-Type` é definido como `application/json;charset=UTF-8`.

### Form-urlencoded

Quando `format` é `"form"`, o body é serializado via `URLSearchParams` e o `Content-Type` é definido como `application/x-www-form-urlencoded;charset=UTF-8`. Apenas valores primitivos são aceitos — objetos e arrays no body retornam `ExceptionHttp.failedSerialization()`.

### GET com query params

Em requisições GET, o campo `data` é convertido automaticamente em query parameters. Apenas valores primitivos são aceitos — objetos e arrays aninhados retornam `ExceptionHttp.failedSerialization()`.

```typescript
import { ServiceHttp } from "@tyforge/http";
import { FUrlPath } from "tyforge/type-fields";
import type { THttpResult } from "@tyforge/http";

abstract class UsersClient extends ServiceHttp {
  // GET /users?page=1&limit=10
  async listUsers(): THttpResult<unknown> {
    return this.get(FUrlPath.createOrThrow("/users"), { page: 1, limit: 10 });
  }
}
```

## Limite da resposta

Respostas acima de 10485760 bytes (10 MB) retornam `ExceptionHttp.invalidParams()`. Redirecionamentos não são seguidos: a requisição falha. Como os headers da resposta viram `FString`, um header vazio ou com mais de 255 caracteres também faz a requisição falhar com `ExceptionHttp.externalApiFailed()`.

## Segurança

A proteção é dividida entre os TypeFields `FUrlOrigin` e `FUrlPath`, que validam a origem e o caminho na criação, e a classe utilitária `ServiceHttpSecurity`, que sanitiza os headers e monta a URL.

### Proteções implementadas

| Ataque | Proteção |
|--------|----------|
| **Path traversal** | `FUrlPath` rejeita caminhos com `../` em qualquer posição |
| **CRLF injection** | `FUrlPath` rejeita caminhos com `\r` ou `\n` |
| **Null byte injection** | `FUrlPath` rejeita caminhos com `\0` |
| **SSRF (parcial)** | `FUrlPath` rejeita URLs absolutas. `FUrlOrigin` exige HTTPS (HTTP só para `localhost` e `127.0.0.1`) e rejeita IPs privados. Redirecionamentos não são seguidos |
| **DNS rebinding** | Opcional: `validateEndpointDns()` aceita qualquer host por padrão. Sobrescreva-o com `ToolNetworkSecurity.resolveAndValidate()`, de `tyforge/tools/network-security` |
| **Header injection** | Remove caracteres `\r`, `\n`, `\0` de chaves e valores de headers |
| **Prototype pollution** | Ignora headers com chaves `__proto__`, `constructor`, `prototype` |

### Métodos de ServiceHttpSecurity

| Método | Assinatura | Descrição |
|--------|-----------|-----------|
| `sanitizeHeaders` | `(headers: Record<string, FString>) => Record<string, FString>` | Remove caracteres perigosos de headers |
| `buildUrl` | `(baseUrl: FUrlOrigin, endpoint: FUrlPath) => Result<FUrlFull, Exceptions>` | Constrói a URL a partir de base + endpoint |

### Exemplo de rejeição

```typescript
import { ServiceHttpSecurity } from "@tyforge/http";
import { FUrlOrigin, FUrlPath } from "tyforge/type-fields";

// Path traversal — rejeitado
const r1 = FUrlPath.create("../etc/passwd");
// isFailure(r1) === true, code: "VALIDATION_ERROR"

// CRLF injection — rejeitado
const r2 = FUrlPath.create("users\r\nX-Injected: true");
// isFailure(r2) === true, code: "VALIDATION_ERROR"

// URL absoluta — rejeitado (evita SSRF)
const r3 = FUrlPath.create("https://evil.com/steal");
// isFailure(r3) === true, code: "VALIDATION_ERROR"

// Path válido — aceito
const r4 = ServiceHttpSecurity.buildUrl(
  FUrlOrigin.createOrThrow("https://api.com"),
  FUrlPath.createOrThrow("/users/123"),
);
// isSuccess(r4) === true, r4.value.getValue() === "https://api.com/users/123"
```

## ExceptionHttp

`ExceptionHttp` estende `Exceptions` (RFC 7807) e fornece factory methods estáticos para cada cenário de erro:

| Factory Method | Código | Status HTTP | Retriável | Quando |
|---------------|--------|-------------|-----------|--------|
| `unsafeEndpoint()` | `UNSAFE_ENDPOINT` | 400 Bad Request | Não | `validateEndpointDns()` retornou `false` |
| `failedUrlConstruction()` | `FAILED_URL_CONSTRUCTION` | 400 Bad Request | Não | Não foi possível construir URL válida |
| `failedSerialization()` | `FAILED_SERIALIZATION` | 400 Bad Request | Não | Falha ao serializar body da requisição |
| `authFailed(cause?)` | `AUTH_FAILED` | 401 Unauthorized | Não | `getAuthHeaders()` falhou (erro original acessível via `error.cause`) |
| `externalApiFailed(externalError?)` | `EXTERNAL_API_FAILED` | 502 Bad Gateway | Sim | API externa retornou status fora de 2xx, falha de rede, redirecionamento ou resposta que não pôde ser lida |
| `invalidParams(detail)` | `INVALID_PARAMS` | 400 Bad Request | Não | `timeout` fora da faixa ou resposta acima de 10 MB |
| `timeout()` | `REQUEST_TIMEOUT` | 504 Gateway Timeout | Sim | Timeout atingido |

O campo `retriable` indica se a operação pode ser tentada novamente. `externalApiFailed` e `timeout` são retriáveis por padrão.

Quando `externalApiFailed` recebe um `IExternalError`, o status e data da resposta externa são armazenados no campo `externalError` (não enumerável — não aparece em `JSON.stringify`):

```typescript
import { ExceptionHttp } from "@tyforge/http";
import { isFailure } from "tyforge/result";

const client = new PaymentGatewayClient();
const result = await client.createCharge(5000, "Pedido #123");

if (isFailure(result) && result.error instanceof ExceptionHttp) {
  const error = result.error;
  // error.status      → 502
  // error.code        → "EXTERNAL_API_FAILED"
  // error.retriable   → true
  // error.externalError?.status → 422 (status real da API externa)
  // error.externalError?.data   → body retornado pela API externa
}
```

## Integração com Result pattern

Toda operação HTTP retorna `Result` — o código consumidor nunca precisa de try/catch:

```typescript
import { isSuccess, isFailure } from "tyforge/result";

const client = new PaymentGatewayClient();
const result = await client.createCharge(5000, "Pedido #123");

if (isSuccess(result)) {
  const { status, data, headers } = result.value;
  console.log(`Charge created: ${status.getValue()}`);
}

if (isFailure(result)) {
  const error = result.error;
  if (error.retriable) {
    // pode tentar novamente
  }
}
```

## Pontos de extensão

A classe `ServiceHttp` foi projetada para ser estendida. Além de `_classInfo`, `endpoint` e `getAuthHeaders()`, o código consumidor pode:

- Sobrescrever `request()` para adicionar retry, circuit breaker ou logging
- Combinar com `IRetryPolicy` e `ICircuitBreaker` da camada de infraestrutura
- Adicionar interceptors antes/depois da requisição ao sobrescrever `request()`
- Sobrescrever `validateEndpointDns()` para rejeitar hosts que resolvem para IPs privados

```typescript
import { ServiceHttp } from "@tyforge/http";
import { isSuccess, ok } from "tyforge/result";
import { FString, FUrlOrigin } from "tyforge/type-fields";
import type { IRequestParams, THttpResult } from "@tyforge/http";

class ResilientClient extends ServiceHttp {
  protected readonly _classInfo = { name: "ResilientClient", version: "1.0.0", description: "HTTP client with retry" };
  readonly endpoint = FUrlOrigin.createOrThrow("https://api.example.com");

  protected async getAuthHeaders() {
    return ok({ "X-Api-Key": FString.createOrThrow("secret") });
  }

  // Override para adicionar retry
  protected override async request<TData>(params: IRequestParams<TData>): THttpResult<unknown> {
    let lastResult = await super.request(params);
    for (let attempt = 0; attempt < 2; attempt++) {
      if (isSuccess(lastResult)) return lastResult;
      if (!lastResult.error.retriable) return lastResult;
      lastResult = await super.request(params);
    }
    return lastResult;
  }
}
```
