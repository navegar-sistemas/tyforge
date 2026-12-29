---
title: Aggregate
sidebar_position: 4
---

# Aggregate

Um **Aggregate** é uma Entity que atua como raiz de consistência e emite eventos de domínio. Toda modificação de estado no agregado pode gerar um ou mais `DomainEvent` que serão consumidos por outros componentes do sistema.

## Assinatura

```typescript
abstract class Aggregate<
  TProps extends IEntityProps,
  TPropsJson = unknown,
> extends Entity<TProps, TPropsJson> {
  private _domainEvents: DomainEvent[] = [];

  protected constructor();

  // Adiciona evento (protegido — somente subclasses)
  protected addDomainEvent(event: DomainEvent): void;

  // Retorna cópia congelada dos eventos
  public getDomainEvents(): ReadonlyArray<DomainEvent>;

  // Limpa todos os eventos (após publicação)
  public clearDomainEvents(): void;
}
```

## Domain Events

### Métodos do Aggregate

| Método | Visibilidade | Descrição |
|--------|-------------|-----------|
| `addDomainEvent(event)` | `protected` | Adiciona um evento à lista interna. Somente a própria classe pode emitir eventos |
| `getDomainEvents()` | `public` | Retorna um `ReadonlyArray` congelado (`Object.freeze`) com todos os eventos pendentes |
| `clearDomainEvents()` | `public` | Limpa a lista de eventos. Deve ser chamado após a publicação dos eventos |

### `DomainEvent<TPayload>`

Classe abstrata que representa um evento de domínio. Toda subclasse concreta define `_classInfo` e `queueName`:

```typescript
abstract class DomainEvent<
  TPayload = Record<string, unknown>,
> extends ClassDomainModels<TDomainEventProps, TDomainEventJson> {
  readonly id: FId;                         // UUID v7 (gerado automaticamente)
  readonly eventName: FString;              // Nome do evento
  readonly payload: TPayload;               // Dados do evento
  readonly occurredAt: FDateTimeISOZMillis; // Momento da ocorrência
  readonly version: FString;                // "1.0.0"
  abstract readonly queueName: FString;     // Fila de destino

  protected constructor(eventName: string, payload: TPayload, occurredAt?: Date);

  // Dois eventos da mesma classe são iguais quando têm o mesmo id
  equals(input: ClassDomainModels<TDomainEventProps, TDomainEventJson>): boolean;
}
```

`toJSON()` e `serialize()` são herdados de `ClassDomainModels` e incluem o `payload`. O tipo de retorno (`TDomainEventJson`) declara os outros campos, mas não o `payload`: para ler o payload com tipo, use `event.payload`.

**Campos:**
- `id` — UUID v7 gerado automaticamente, garante unicidade e ordenação temporal
- `eventName` — nome descritivo do evento (ex.: `"pedido.criado"`)
- `payload` — dados arbitrários tipados pelo genérico `TPayload`
- `occurredAt` — timestamp do evento (padrão: `new Date()`)
- `version` — versão do schema do evento, fixo em `"1.0.0"`
- `queueName` — abstrato, deve ser definido pela subclasse (nome da fila/tópico de destino)

## Exemplo completo

```typescript
import {
  Aggregate, DomainEvent, ExceptionBusiness, FId, FString, FInt,
  err, isSuccess, ok,
} from "tyforge";
import type { Exceptions, IEntityProps, Result } from "tyforge";

// 1. Defina o evento de domínio
interface TEventPedidoCriadoPayload extends Record<string, unknown> {
  pedidoId: string;
  clienteNome: string;
  total: number;
}

class EventPedidoCriado extends DomainEvent<TEventPedidoCriadoPayload> {
  protected readonly _classInfo = { name: "EventPedidoCriado", version: "1.0.0", description: "Evento de pedido criado" };
  readonly queueName = FString.createOrThrow("pedidos.criado");

  static create(payload: TEventPedidoCriadoPayload): EventPedidoCriado {
    return new EventPedidoCriado("pedido.criado", payload);
  }
}

// 2. Defina os tipos do agregado
interface IPedidoProps extends IEntityProps {
  id?: FId;
  cliente: FString;
  total: FInt;
}

interface IPedidoJson {
  id?: string;
  cliente: string;
  total: number;
}

// 3. Implemente o Aggregate
class Pedido extends Aggregate<IPedidoProps, IPedidoJson> {
  protected readonly _classInfo = {
    name: "Pedido",
    version: "1.0.0",
    description: "Agregado de pedido",
  };

  override id?: FId;
  cliente: FString;
  total: FInt;

  private constructor(props: IPedidoProps) {
    super();
    this.id = props.id;
    this.cliente = props.cliente;
    this.total = props.total;
  }

  static create(props: IPedidoProps): Result<Pedido, Exceptions> {
    // Regra de negócio: a falha volta no Result, sem throw
    if (props.total.getValue() <= 0) {
      return err(ExceptionBusiness.invalidBusinessRule("Total deve ser positivo"));
    }

    const pedido = new Pedido(props);

    // Emitir evento de domínio
    pedido.addDomainEvent(EventPedidoCriado.create({
      pedidoId: pedido.id?.getValue() ?? "",
      clienteNome: pedido.cliente.getValue(),
      total: pedido.total.getValue(),
    }));

    return ok(pedido);
  }
}

// 4. Use o Aggregate
const result = Pedido.create({
  id: FId.generate(),
  cliente: FString.createOrThrow("Maria Silva"),
  total: FInt.createOrThrow(15000),
});

if (isSuccess(result)) {
  const pedido = result.value;

  // Acessar eventos pendentes
  const eventos = pedido.getDomainEvents();
  console.log(eventos.length); // 1
  console.log(eventos[0].eventName.getValue()); // "pedido.criado"
  console.log(eventos[0].toJSON());
  // {
  //   id: "uuid-v7",
  //   eventName: "pedido.criado",
  //   occurredAt: "2024-01-15T10:30:00.000Z",
  //   version: "1.0.0",
  //   payload: { pedidoId: "...", clienteNome: "Maria Silva", total: 15000 },
  //   queueName: "pedidos.criado"
  // }

  // Limpar após publicação
  pedido.clearDomainEvents();
  pedido.getDomainEvents().length; // 0
}
```

## Fluxo típico de domain events

1. O Aggregate executa uma operação de negócio
2. Dentro da operação, chama `this.addDomainEvent(EventMeuEvento.create(...))`
3. O repositório (ou unit of work) persiste o agregado
4. Após persistência bem-sucedida, publica os eventos via `getDomainEvents()`
5. Chama `clearDomainEvents()` para limpar a fila

Esse padrão garante que eventos só sejam publicados após a persistência ter sucesso, evitando inconsistências entre estado e eventos.
