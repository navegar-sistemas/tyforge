---
title: Value Object
sidebar_position: 3
---

# Value Object

Um **Value Object** é um objeto de domínio sem identidade própria. Dois Value Objects são considerados iguais quando seus atributos são estruturalmente idênticos.

## Assinatura

```typescript
abstract class ValueObject<TProps, TPropsJson> extends ClassDomainModels<
  TProps,
  TPropsJson
> {
  equals(input: ClassDomainModels<TProps, TPropsJson>): boolean;
}
```

## Comparação estrutural

O método `equals()` compara Value Objects serializando ambos para JSON, no nível `"redacted"` (todos os campos visíveis), e comparando as strings resultantes:

```typescript
equals(input: ClassDomainModels<TProps, TPropsJson>): boolean {
  if (!input || input.constructor !== this.constructor) return false;
  return (
    JSON.stringify(this.serialize("redacted")) ===
    JSON.stringify(input.serialize("redacted"))
  );
}
```

**Regras:**
- Retorna `false` se `input` for nulo/undefined
- Retorna `false` se os construtores forem diferentes
- Compara a representação JSON completa dos dois objetos, inclusive campos `private` e `redacted`
- Todos os TypeFields são desembrulhados para primitivos antes da comparação

## Quando usar Value Object vs Entity

| Critério | Value Object | Entity |
|----------|-------------|--------|
| **Identidade** | Não possui — definido pelos atributos | Possui — definido pelo ID |
| **Igualdade** | Por estrutura (todos os campos) | Por identidade (ID) |
| **Ciclo de vida** | Substituível — trocar por outro com mesmos valores | Rastreável — persiste com mesmo ID |
| **Exemplos** | Endereço, Dinheiro, Período, Coordenada | Usuário, Pedido, Conta, Produto |

**Regra prática:** se dois objetos com os mesmos valores são intercambiáveis no domínio, use Value Object. Se precisam ser rastreados individualmente ao longo do tempo, use Entity.

## Exemplo

```typescript
import { ValueObject, FString, FInt, isSuccess, ok } from "tyforge";
import type { Exceptions, Result } from "tyforge";

// 1. Defina os tipos
interface IEnderecoProps {
  rua: FString;
  numero: FInt;
  cidade: FString;
}

interface IEnderecoJson {
  rua: string;
  numero: number;
  cidade: string;
}

// 2. Implemente o Value Object
class Endereco extends ValueObject<IEnderecoProps, IEnderecoJson> {
  protected readonly _classInfo = {
    name: "Endereco",
    version: "1.0.0",
    description: "Endereço completo",
  };

  rua: FString;
  numero: FInt;
  cidade: FString;

  private constructor(props: IEnderecoProps) {
    super();
    this.rua = props.rua;
    this.numero = props.numero;
    this.cidade = props.cidade;
  }

  static create(props: IEnderecoProps): Result<Endereco, Exceptions> {
    // Regras de negócio entram aqui e retornam err(...) quando violadas
    return ok(new Endereco(props));
  }
}

// 3. Comparação estrutural
const end1 = Endereco.create({
  rua: FString.createOrThrow("Rua das Flores"),
  numero: FInt.createOrThrow(100),
  cidade: FString.createOrThrow("Curitiba"),
});

const end2 = Endereco.create({
  rua: FString.createOrThrow("Rua das Flores"),
  numero: FInt.createOrThrow(100),
  cidade: FString.createOrThrow("Curitiba"),
});

if (isSuccess(end1) && isSuccess(end2)) {
  end1.value.equals(end2.value); // true — mesmos valores

  // Serializar
  const json = end1.value.toJSON();
  // { rua: "Rua das Flores", numero: 100, cidade: "Curitiba" }
}
```

## Herança

`ValueObject` é a classe base para `Dto`, `DtoReq` e `DtoRes`, usados no transporte de dados, e para `Paginated`. Veja [Dto](/guia/domain-models/dto) para mais detalhes.
