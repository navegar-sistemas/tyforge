---
title: Entity
sidebar_position: 2
---

# Entity

Uma **Entity** é um objeto de domínio que possui identidade própria. Duas entidades são consideradas iguais quando possuem o mesmo construtor e o mesmo valor de `id`, independentemente dos demais atributos.

## Assinatura

```typescript
abstract class Entity<
  TProps extends IEntityProps,
  TPropsJson = unknown,
> extends ClassDomainModels<TProps, TPropsJson> {
  readonly id?: TEntityId;

  protected constructor();

  public equals(other: this): boolean;
}
```

## Interface `IEntityProps`

Toda Entity exige que suas props estendam `IEntityProps`:

```typescript
export type TEntityId = FId | FIdSeq;

export interface IEntityProps {
  id?: TEntityId;
}
```

O `id` é opcional — permite criar entidades que ainda não foram persistidas (sem ID atribuído). Após a persistência, o ID é definido e a entidade passa a ser identificável.

## Comparação por identidade

O método `equals()` compara entidades pelo valor do ID:

```typescript
public equals(other: this): boolean {
  if (!other) return false;
  if (this === other) return true;
  if (other.constructor !== this.constructor) return false;
  if (!this.id || !other.id) return false;
  return this.id.getValue() === other.id.getValue();
}
```

**Regras:**
- Retorna `false` se `other` for nulo/undefined
- Retorna `true` se for a mesma instância, mesmo sem ID
- Retorna `false` se os construtores forem diferentes (classes diferentes)
- Retorna `false` se qualquer um dos IDs for undefined
- Nos demais casos, retorna `true` somente se ambos os IDs tiverem o mesmo valor

## Exemplo

```typescript
import { Entity, FId, FString, FEmail, isSuccess, ok } from "tyforge";
import type { Exceptions, IEntityProps, Result } from "tyforge";

// 1. Defina os tipos
interface IUsuarioProps extends IEntityProps {
  id?: FId;
  nome: FString;
  email: FEmail;
}

interface IUsuarioJson {
  id?: string;
  nome: string;
  email: string;
}

// 2. Implemente a Entity
class Usuario extends Entity<IUsuarioProps, IUsuarioJson> {
  protected readonly _classInfo = {
    name: "Usuario",
    version: "1.0.0",
    description: "Entidade de usuário do sistema",
  };

  override id?: FId;
  nome: FString;
  email: FEmail;

  private constructor(props: IUsuarioProps) {
    super();
    this.id = props.id;
    this.nome = props.nome;
    this.email = props.email;
  }

  static create(props: IUsuarioProps): Result<Usuario, Exceptions> {
    // Regras de negócio entram aqui e retornam err(...) quando violadas
    return ok(new Usuario(props));
  }
}

// 3. Use a Entity
const result = Usuario.create({
  id: FId.generate(),
  nome: FString.createOrThrow("Maria Silva"),
  email: FEmail.createOrThrow("maria@email.com"),
});

if (isSuccess(result)) {
  const usuario = result.value;

  // Serializar para JSON
  const json = usuario.toJSON();
  // { id: "uuid-aqui", nome: "Maria Silva", email: "maria@email.com" }

  // Comparar por identidade
  const outro = Usuario.create({
    id: usuario.id,
    nome: FString.createOrThrow("Maria S."), // nome diferente
    email: FEmail.createOrThrow("maria@outro.com"), // email diferente
  });
  if (isSuccess(outro)) usuario.equals(outro.value); // true — mesmo ID
}
```

## Herança

`Entity` é a classe base para `Aggregate`, que adiciona suporte a domain events. Veja [Aggregate](/guia/domain-models/aggregate) para mais detalhes.
