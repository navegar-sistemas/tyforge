---
title: Flexibilizações e ADR
---

# Flexibilizações e ADR

Os padrões desta documentação são o caminho ideal, e todo código novo começa por eles. Às vezes, porém, um padrão não atende a uma regra de negócio específica. Nesse caso o projeto pode flexibilizá-lo naquele ponto, desde que registre a decisão em um **ADR** (Architecture Decision Record).

O ADR é um documento curto, versionado junto com o código do **seu projeto**. Ele diz onde o padrão foi flexibilizado, por que e até quando. Sem esse registro, quem chega depois encontra o trecho, supõe que ele é o padrão e o copia.

## Quando flexibilizar

Antes de flexibilizar, confirme as três condições:

1. A regra de negócio é real e está identificada.
2. O padrão foi tentado, e dá para explicar por que ele não atende.
3. O desvio cabe em um local delimitado: um método ou um arquivo.

Pressa, preferência pessoal e "já existe um trecho assim no projeto" não são motivos.

Se a mesma flexibilização aparece em vários lugares, o problema não é mais pontual. Reveja o padrão do projeto em vez de abrir mais um ADR igual.

## O caso do `throw`

O padrão para erros é devolver a exception em um `Result`, com `err()`. Veja [Exceptions](/guia/exceptions/visao-geral#como-devolver-uma-exception).

| Onde | `throw` |
|------|---------|
| Domínio (`Entity`, `Aggregate`, `ValueObject`, `Dto`) | Não use. Retorne `Result` |
| Repository, Mapper e clientes de serviço | Não use. Converta a falha em `err()` |
| UseCase | O padrão é `Result`. `throw` só como flexibilização, com ADR |

Ao usar `throw` em um UseCase:

- Lance sempre uma exception do TyForge, nunca `new Error()`.
- Capture o erro o mais perto possível do `throw` e volte para `Result`. Assim a assinatura do `execute()` não muda, e quem chama não precisa saber da flexibilização.
- Se o erro precisar sair do `execute()`, registre no ADR quem o captura. O tipo de retorno não mostra mais essa falha.
- Aponte o ADR em um comentário no código.

### Exemplo

Uma transferência debita uma conta e credita outra. Se o crédito falhar, o débito tem de ser desfeito. Neste projeto, a biblioteca de banco só desfaz a transação quando o callback lança um erro. Um `return err(...)` ali dentro confirmaria o débito sozinho.

```typescript
import { UseCase, Exceptions, ok, err, isFailure } from "tyforge";
import type { Result, ResultPromise } from "tyforge";
import type { DtoTransferMoney } from "./dto-transfer-money";
import type { Transfer } from "./transfer.aggregate";
import type { IDatabase } from "./database.interface";

class TransferMoney extends UseCase<
  DtoTransferMoney,
  Result<Transfer, Exceptions>
> {
  protected readonly _classInfo = {
    name: "TransferMoney",
    version: "1.0.0",
    description: "Transfere valores entre contas",
  };

  constructor(private readonly database: IDatabase) {
    super();
  }

  async execute(dto: DtoTransferMoney): ResultPromise<Transfer, Exceptions> {
    try {
      const transfer = await this.database.transaction(async (accounts) => {
        // ADR-0007: the library only rolls back when the callback throws
        const debit = await accounts.debit(dto);
        if (isFailure(debit)) throw debit.error;

        const credit = await accounts.credit(dto);
        if (isFailure(credit)) throw credit.error;

        return credit.value;
      });
      return ok(transfer);
    } catch (error) {
      if (error instanceof Exceptions) return err(error);
      throw error;
    }
  }
}
```

O `throw` existe só dentro da transação. O `catch` devolve as falhas esperadas como `Result`, e o controller trata este UseCase como qualquer outro. Um erro que não é `Exceptions` é inesperado e segue para o tratamento global de erros.

## Como registrar

Crie um arquivo por decisão, com número sequencial que nunca é reaproveitado:

```
docs/adr/
  0007-throw-na-transacao-de-transferencia.md
  0008-...
```

### Modelo

```markdown
# ADR-NNNN: título curto da decisão

- **Status:** proposto | aceito | encerrado | substituído pelo ADR-NNNN
- **Data:** AAAA-MM-DD
- **Responsáveis:** quem decidiu e quem revisou
- **Débito técnico:** sim | não

## Padrão flexibilizado

Qual padrão deixou de ser seguido, com link para a documentação.

## Onde

Arquivo, classe e método. O ADR vale só para o que está listado aqui.

## Por quê

A regra de negócio e o motivo de o padrão não atendê-la.

## Alternativas avaliadas

O que foi tentado dentro do padrão e por que não serviu.

## Decisão

O que foi feito e como o efeito fica contido no local.

## Consequências

Riscos, cuidados para quem mexer no trecho e testes que o cobrem.

## Saída

Se for débito técnico: o que falta para voltar ao padrão, quem cuida e o prazo.
Se não for: em que situação a decisão deve ser revista.
```

### Exemplo preenchido

```markdown
# ADR-0007: throw na transação de transferência

- **Status:** aceito
- **Data:** 2026-03-10
- **Responsáveis:** time de Pagamentos, revisado pela arquitetura
- **Débito técnico:** sim

## Padrão flexibilizado

UseCase devolve falhas com `err()`, sem `throw`:
https://tyforge.navegarsistemas.com.br/guia/application/use-case

## Onde

`src/modules/transfer/application/transfer-money.use-case.ts`,
callback de `transaction()` em `TransferMoney.execute()`.

## Por quê

Débito e crédito precisam ser confirmados ou desfeitos juntos. A biblioteca
de banco só desfaz a transação quando o callback lança um erro.

## Alternativas avaliadas

- Retornar `err()` no callback: a transação é confirmada com o débito feito.
- Estornar o débito depois da falha: o estorno também pode falhar e deixa o
  saldo errado nesse intervalo.

## Decisão

Lançar a exception do `Result` dentro do callback. O `execute()` captura o
erro e devolve `err()`, então a assinatura continua no padrão.

## Consequências

- Não capture erros dentro do callback: a transação seria confirmada.
- O teste "desfaz o débito quando o crédito falha" cobre este trecho.

## Saída

Criar uma função de transação que desfaça ao receber `err()` e remover o
`throw`. Responsável: time de Pagamentos. Prazo: 2026-06-30.
```

## É débito técnico?

| Resposta | Quando | O que o ADR precisa ter |
|----------|--------|-------------------------|
| **Sim** | Existe um caminho dentro do padrão, que ainda não foi feito | O que falta, responsável e prazo |
| **Não** | A flexibilização é a melhor solução para aquele caso | A situação em que a decisão deve ser revista |

## Para a flexibilização não virar padrão

- **O ADR não é precedente.** Ele autoriza só o local listado em "Onde". Outro local exige outra avaliação e outro ADR.
- **O código aponta para o ADR.** O comentário `// ADR-0007: motivo` fica junto do trecho.
- **O exemplo a seguir é a documentação**, não o trecho flexibilizado.
- **A revisão de código confere.** Um desvio sem ADR volta para o padrão ou ganha um ADR antes do merge. O linter não substitui essa revisão: a regra `no-throw-in-domain` cobre só o domínio, e não os UseCases.
- **O ADR tem fim.** Quando o código volta ao padrão, mude o status para `encerrado` e remova o comentário. O arquivo fica como histórico.

## Próximos passos

- [Exceptions](/guia/exceptions/visao-geral) — o padrão para representar erros
- [UseCase](/guia/application/use-case) — o padrão da camada de aplicação
- [Result Pattern](/guia/result/visao-geral) — como devolver e tratar falhas
