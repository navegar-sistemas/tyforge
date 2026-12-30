---
title: UseCase
sidebar_position: 1
---

# UseCase

O `UseCase` é a classe abstrata base para casos de uso da camada de aplicação. Ele orquestra a lógica de negócio: recebe um DTO validado e retorna um `Result` com o domain model ou com a exception que explica a falha.

## Definição

```typescript
abstract class UseCase<TInput, TOutput> extends Class {
  abstract execute(input: TInput): Promise<TOutput>;
}
```

O `UseCase` estende `Class` (classe base interna do framework), herdando a obrigatoriedade de definir `_classInfo` com `name`, `version` e `description`.

Declare o `TOutput` como `Result<T, Exceptions>`. O retorno do `execute()` passa a ser `ResultPromise<T, Exceptions>`, que é um alias para `Promise<Result<T, Exceptions>>`:

```typescript
class RegisterUser extends UseCase<DtoCreateUser, Result<User, Exceptions>> {
  async execute(dto: DtoCreateUser): ResultPromise<User, Exceptions> { /* ... */ }
}
```

## Por que retornar `Result`

O UseCase segue o mesmo padrão de TypeFields, domain models, mappers e repositórios: a falha volta como valor, em uma [exception](/guia/exceptions/visao-geral) dentro do `Result`.

- **A assinatura mostra a falha.** Com `throw`, o tipo `Promise<User>` esconde que o caso de uso pode falhar.
- **O compilador cobra o tratamento.** Sem checar o `Result`, o código não acessa o `User`.
- **O tipo do erro é preservado.** Em um `catch`, o erro chega como `unknown`.

## Regras de uso

| Regra | Descrição |
|-------|-----------|
| Input é sempre um DTO (`DtoReq`, `DtoIn` ou `Dto`) | Nunca use primitivos como entrada. Veja [qual usar](/guia/domain-models/dto#qual-usar) |
| Output é sempre um `Result` com domain model | Nunca retorne primitivos: o valor de sucesso é um `Aggregate`, `Entity`, `ValueObject`, `DtoOut` ou `DtoRes` |
| DTO já deve estar validado | O controller valida e cria o DTO antes de chamar o UseCase |
| Falhas esperadas voltam no `Result` | Repasse o `Result` de falha recebido ou crie um com `err(ExceptionBusiness...)` |
| `throw` é exceção à regra | Só quando o padrão não atende a uma regra de negócio, e com ADR. Veja [Quando usar `throw`](#quando-usar-throw) |

## Exemplo completo

```typescript
import { UseCase, isFailure } from "tyforge";
import type {
  Exceptions, RepositoryCrud, Result, ResultPromise,
} from "tyforge";

// DTO validado pelo controller
import type { DtoCreateUser } from "./dto-create-user";
// Aggregate com regras de negócio
import { User } from "./user.aggregate";

type IRepositoryUser = Pick<RepositoryCrud<User>, "create">;

class RegisterUser extends UseCase<DtoCreateUser, Result<User, Exceptions>> {
  protected readonly _classInfo = {
    name: "RegisterUser",
    version: "1.0.0",
    description: "Registra um novo usuário",
  };

  constructor(private readonly repository: IRepositoryUser) {
    super();
  }

  async execute(dto: DtoCreateUser): ResultPromise<User, Exceptions> {
    // 1. Aggregate recebe TypeFields do DTO e aplica regras de negócio
    const user = User.create({
      name: dto.body.name,
      email: dto.body.email,
      age: dto.body.age,
    });
    if (isFailure(user)) return user;

    // 2. Persistir
    const saved = await this.repository.create(user.value);
    if (isFailure(saved)) return saved;

    // 3. Despachar eventos só depois de persistir
    for (const event of user.value.getDomainEvents()) {
      // await this.eventBus.publish(event);
    }
    user.value.clearDomainEvents();

    return user;
  }
}
```

## Fluxo típico

O fluxo completo desde o controller até a persistência segue esta sequência:

1. **Controller** recebe dados brutos do request
2. **Controller** cria o `Dto` com `DtoCreateUser.create(rawData)` — se falhar, retorna erro ao cliente
3. **Controller** chama `execute(dto)`
4. **UseCase** cria o Aggregate com `User.create(...)` — se falhar, retorna o `Result` de falha
5. **UseCase** persiste no repositório — se falhar, retorna o `Result` de falha — e despacha eventos
6. **UseCase** retorna o domain model em um `Result` de sucesso
7. **Controller** converte o `Result` em resposta HTTP: o `status` da exception em caso de falha, o domain model (opcionalmente via `DtoRes`) em caso de sucesso

```typescript
// No controller (exemplo simplificado, com Express)
import type { Request, Response } from "express";
import { OHttpStatus, isFailure } from "tyforge";
import { DtoCreateUser } from "./dto-create-user";
import type { RegisterUser } from "./register-user";

async function handleRegister(
  useCase: RegisterUser,
  req: Request,
  res: Response,
) {
  const dto = DtoCreateUser.create(req.body);
  if (isFailure(dto)) {
    return res.status(dto.error.status).json(dto.error);
  }

  const user = await useCase.execute(dto.value);
  if (isFailure(user)) {
    return res.status(user.error.status).json(user.error);
  }

  return res.status(OHttpStatus.CREATED).json(user.value.toJSON());
}
```

O controller não precisa de try/catch para as falhas esperadas. Um erro que ainda assim seja lançado é inesperado, como um bug, e deve chegar ao tratamento global de erros do framework HTTP.

## Quando usar `throw`

`throw` é permitido em um UseCase, mas não é o padrão. Use-o apenas quando devolver a exception no `Result` não for suficiente para cumprir uma regra de negócio. Um exemplo é a biblioteca de banco que só desfaz a transação quando o callback lança um erro.

Nesse caso, documente a decisão em um **ADR no seu projeto**, com o local exato, o motivo e se é débito técnico. Assim o trecho não é confundido com o padrão e copiado para outros UseCases. O modelo do ADR e um exemplo completo estão em [Flexibilizações e ADR](/guia/flexibilizacoes).

## Próximos passos

- [Flexibilizações e ADR](/guia/flexibilizacoes) — como registrar um desvio do padrão
- [Exceptions](/guia/exceptions/visao-geral) — os erros devolvidos no `Result`
- [Mapper](/guia/application/mapper) — conversão entre Domain e Persistence
- [Repository](/guia/infrastructure/repository) — interface de persistência
- [Dto](/guia/domain-models/dto) — Data Transfer Objects com TypeFields
