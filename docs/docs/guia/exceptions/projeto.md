---
title: Exceptions do projeto
sidebar_position: 3
---

# Exceptions do projeto

As exceptions prontas, como `ExceptionBusiness` e `ExceptionNotFound`, cobrem os erros comuns. Quando o seu domínio tem erros próprios, que quem chama precisa distinguir pelo `code`, crie uma exception no projeto.

## Padrão

- **Classe base:** `Exceptions`. Não estenda `ExceptionBusiness` nem outra exception pronta: o construtor delas é privado, e o TypeScript recusa com o erro TS2675.
- **Nome e arquivo:** prefixo `Exception` e um assunto do domínio, no arquivo `{assunto}.exception.ts`. `ExceptionOrder` fica em `order.exception.ts`.
- **Uma classe por assunto**, com um factory method estático por erro. O construtor é privado, então toda exception nasce de um factory method.
- **Status** sempre via `OHttpStatus`, nunca o número.

## Exemplo completo

```typescript title="order.exception.ts"
import { Exceptions, OHttpStatus } from "tyforge";
import type { IExceptionDetails } from "tyforge";

export class ExceptionOrder extends Exceptions {
  override readonly typeInference = "ExceptionOrder";

  private constructor(details: IExceptionDetails) {
    super(details);
  }

  static alreadyShipped(orderId: string): ExceptionOrder {
    return new ExceptionOrder({
      type: "order/already-shipped",
      title: "Pedido já enviado",
      detail: "O pedido já foi enviado e não pode mais ser alterado",
      status: OHttpStatus.CONFLICT,
      instance: "",
      uri: "",
      code: "ORDER_ALREADY_SHIPPED",
      additionalFields: { orderId },
      retriable: false,
    });
  }

  static outOfStock(sku: string): ExceptionOrder {
    return new ExceptionOrder({
      type: "order/out-of-stock",
      title: "Produto sem estoque",
      detail: `O produto ${sku} não tem estoque suficiente`,
      status: OHttpStatus.UNPROCESSABLE_ENTITY,
      instance: "",
      uri: "",
      code: "ORDER_OUT_OF_STOCK",
      field: "sku",
    });
  }
}
```

## Como preencher cada campo

| Campo | Regra | Exemplo |
|-------|-------|---------|
| `type` | `{assunto}/{erro}` em kebab-case | `order/already-shipped` |
| `code` | `{ASSUNTO}_{ERRO}` em UPPER_SNAKE_CASE. É por ele que o cliente identifica o erro: não mude depois de publicado | `ORDER_ALREADY_SHIPPED` |
| `title` | Resumo curto, igual em todas as ocorrências | `Pedido já enviado` |
| `detail` | Explicação desta ocorrência. Vai na resposta: não inclua dado sensível | `O produto X não tem estoque suficiente` |
| `status` | `OHttpStatus` que a borda HTTP deve devolver | `OHttpStatus.CONFLICT` |
| `instance` e `uri` | Obrigatórios. Use `""` se o projeto não publica URIs de erro | `""` |
| `field` | Campo da entrada que causou o erro, se houver | `sku` |
| `additionalFields` | Dados extras. Também vão na resposta | `{ orderId }` |
| `retriable` | `false` quando repetir a mesma operação nunca vai funcionar. O padrão é `true` | `false` |

## Uso

Devolva a exception em um `Result`, como as prontas:

```typescript
import { err, ok } from "tyforge";
import type { Exceptions, Result } from "tyforge";
import { ExceptionOrder } from "./order.exception";

function cancel(orderId: string, shipped: boolean): Result<true, Exceptions> {
  if (shipped) return err(ExceptionOrder.alreadyShipped(orderId));
  return ok(true);
}

const result = cancel("42", true);
if (!result.success) {
  result.error.code; // "ORDER_ALREADY_SHIPPED"
  result.error.status; // 409
  result.error instanceof ExceptionOrder; // true
}
```
