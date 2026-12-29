---
title: WebSocket Client
sidebar_position: 1
---

# WebSocket Client

O pacote `@tyforge/websocket` fornece uma classe base abstrata `ServiceWebSocket` para construir clientes WebSocket type-safe com Result pattern, reconnect automático e proteção contra SSRF.

## Conceito

`ServiceWebSocket` estende `ServiceBase` e encapsula a API nativa `WebSocket` (Node.js >=24) com:

- Conversão automática de `https://` para `wss://` (e `http://localhost` para `ws://`)
- Ponto de extensão para validar o DNS antes da conexão (`validateEndpointDns()`)
- Reconnect opcional com backoff exponencial, jitter e delay cap de 30s
- Sanitização de mensagens contra prototype pollution com limite de profundidade
- Subscribe/unsubscribe por nome de evento
- Timeout configurável na conexão, de 1 a 300000ms
- Retorno sempre via Result pattern

## Criando um cliente WebSocket

```typescript
import { ServiceWebSocket } from "@tyforge/websocket";
import { ok } from "tyforge/result";
import { FString, FInt, FBoolean, FUrlOrigin } from "tyforge/type-fields";
import type { TWebSocketResult } from "@tyforge/websocket";
import type { Result } from "tyforge/result";
import type { Exceptions } from "tyforge/exceptions";

class ChatService extends ServiceWebSocket {
  protected readonly _classInfo = { name: "ChatService", version: "1.0.0", description: "Chat WebSocket client" };
  readonly endpoint = FUrlOrigin.createOrThrow("https://chat.api.com");

  protected async getAuthHeaders(): Promise<Result<Record<string, FString>, Exceptions>> {
    return ok({ "Authorization": FString.createOrThrow("Bearer my-token") });
  }

  connectToChat(): TWebSocketResult<FString> {
    return this.connect({
      authenticated: FBoolean.createOrThrow(true),
      timeout: FInt.createOrThrow(5000),
      reconnect: FBoolean.createOrThrow(true),
      maxReconnectAttempts: FInt.createOrThrow(5),
    });
  }

  sendMessage(text: string): TWebSocketResult<void> {
    return this.send(FString.createOrThrow("chat.message"), { text });
  }

  onMessage(handler: (data: Record<string, unknown>) => void): Result<FString, Exceptions> {
    return this.subscribe(FString.createOrThrow("chat.message"), handler);
  }
}
```

Os métodos devolvem o `Result` do cliente: quem chama trata a falha com `isFailure()`, sem try/catch.

Chame `subscribe()` depois do `connect()`: sem conexão, ele retorna `ExceptionWebSocket.subscriptionFailed()`. O valor de sucesso é o identificador da inscrição, usado no `unsubscribe()`.

## Métodos

Todos são `protected`, para uso dentro da classe concreta:

| Método | Retorno | Descrição |
|--------|---------|-----------|
| `connect(options?)` | `TWebSocketResult<FString>` | Abre a conexão. Opções: `headers`, `authenticated`, `timeout`, `reconnect`, `maxReconnectAttempts` |
| `disconnect()` | `TWebSocketResult<void>` | Fecha a conexão aberta sem disparar o reconnect e remove as inscrições |
| `send(event, data)` | `TWebSocketResult<void>` | Envia `{ event, data }` em JSON |
| `subscribe(event, handler)` | `Result<FString, Exceptions>` | Registra um handler para o evento |
| `unsubscribe(subscriptionId)` | `Result<void, Exceptions>` | Remove uma inscrição |

`TWebSocketResult<T>` é `Promise<Result<T, Exceptions>>`.

## Segurança

| Proteção | Descrição |
|----------|-----------|
| IPs privados | `FUrlOrigin` rejeita 10.x, 172.16-31.x, 192.168.x, 169.254.x, 127.x (exceto `http://127.0.0.1`), CGNAT e IPv6 loopback, link-local e ULA no endpoint |
| DNS rebinding | Opcional: `validateEndpointDns()` aceita qualquer host por padrão. Sobrescreva-o com `ToolNetworkSecurity.resolveAndValidate()`, de `tyforge/tools/network-security`, que também reconhece IPv4-mapped IPv6 (`::ffff:10.0.0.1`) |
| Header injection | Headers sanitizados contra CRLF, null bytes e prototype pollution |
| Prototype pollution | `sanitizeMessage()` remove `__proto__`, `constructor` e `prototype` de objetos e arrays aninhados |
| Profundidade | Limite de 50 níveis na sanitização — retorna `Result` com erro explícito |
| Tamanho | Mensagens acima de 10MB são descartadas antes do `JSON.parse` |

## Reconnect

O reconnect é desligado por padrão. Com `reconnect: FBoolean.createOrThrow(true)` no `connect()`, ele usa backoff exponencial com jitter:

- Base delay: 1s, dobrando a cada tentativa
- Delay cap: 30s (nunca excede)
- Jitter: 50-100% do delay calculado (previne thundering herd)
- Tentativas configuráveis via `maxReconnectAttempts` (default: 3)

## ExceptionWebSocket

| Factory Method | Código | Status | Retriable |
|---------------|--------|--------|-----------|
| `connectionFailed()` | `WS_CONNECTION_FAILED` | 502 | Sim |
| `connectionTimeout()` | `WS_CONNECTION_TIMEOUT` | 504 | Sim |
| `disconnected()` | `WS_DISCONNECTED` | 503 | Sim |
| `sendFailed(event)` | `WS_SEND_FAILED` | 502 | Sim |
| `subscriptionFailed(event)` | `WS_SUBSCRIPTION_FAILED` | 400 | Não |
| `authFailed(cause?)` | `WS_AUTH_FAILED` | 401 | Não |
| `invalidMessage()` | `WS_INVALID_MESSAGE` | 400 | Não |
| `invalidParams(detail)` | `WS_INVALID_PARAMS` | 400 | Não |

## Instalação

```bash
npm install @tyforge/websocket
```

```typescript
import { ServiceWebSocket, ServiceWebSocketSecurity, ExceptionWebSocket } from "@tyforge/websocket";
```
