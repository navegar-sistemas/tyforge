---
title: Batch Create
sidebar_position: 4
---

# batchCreate

Valida múltiplos itens de uma vez, coletando todos os sucessos e falhas separadamente. O limite é de 1000000 de itens por chamada: acima disso, o método lança erro.

## Sequencial (padrão)

```typescript
import { SchemaBuilder, FString, FEmail, FInt } from "tyforge";
import type { ISchema } from "tyforge";

const userSchema = {
  name: { type: FString },
  email: { type: FEmail },
  age: { type: FInt },
} satisfies ISchema;

const validator = SchemaBuilder.compile(userSchema);

const items = [
  { name: "Maria", email: "maria@test.com", age: 28 },
  { name: "", email: "invalid", age: 0 },  // inválido
  { name: "Joao", email: "joao@test.com", age: 30 },
];

const result = await validator.batchCreate(items);

console.log(result.ok.length);      // 2 (itens válidos)
console.log(result.errors.length);   // 1 (itens inválidos)
console.log(result.errors[0].index); // 1 (índice original)
```

## Paralelo (worker threads)

:::info Browser / React Native
O modo paralelo (`concurrency > 1`) requer Node.js com `worker_threads`. Em ambientes browser ou React Native, `batchCreate()` faz fallback automático para o modo sequencial — sem erro, sem configuração. O campo `browser` no `package.json` do TyForge cuida dessa troca de forma transparente.
:::

Use worker threads para tirar a validação da thread principal:

```typescript
const items = await loadItemsFromDatabase();

const result = await validator.batchCreate(items, {
  concurrency: 4,       // número de worker threads
  chunkSize: 10000,     // itens por chunk de worker
  workerTimeout: 30000, // tempo máximo por chunk, em ms
});
```

O programador decide quando paralelizar. Sem opções, executa sequencialmente com zero overhead.

### Opções

| Opção | Tipo | Padrão | Descrição |
|-------|------|--------|-----------|
| `concurrency` | `number` | `1` | Número de worker threads. `1` = sequencial. Limitado ao número de CPUs e a 16. |
| `chunkSize` | `number` | `10000` | Itens por chunk de worker. Máximo: `100000`. |
| `workerTimeout` | `number` | `30000` | Tempo máximo de cada chunk, em milissegundos (de `1000` a `300000`). Se estourar, o lote inteiro é validado em modo sequencial. |

### Quando usar paralelo

O modo paralelo tem um custo próprio: iniciar os workers, copiar os itens entre as threads e reconstruir as instâncias na thread principal. Com schemas de TypeFields simples, esse custo é maior que o da validação, e o modo sequencial termina antes. Tempos de referência com o schema do exemplo acima (`FString`, `FEmail` e `FInt`):

| Itens | Sequencial | 4 workers (`chunkSize` padrão) | Recomendação |
|-------|-----------|-----------|--------------|
| 10K | ~2ms | ~50ms | Sequencial |
| 100K | ~30ms | ~200ms | Sequencial |
| 1M | ~320ms | ~2s | Sequencial |

Um `chunkSize` maior reduz o número de workers iniciados e o tempo total. Antes de escolher o paralelo, meça com o seu schema e o seu volume de dados.

### Casos de uso

- **Migração de banco de dados**: validar grandes volumes de registros antes de inserir em novo schema (em lotes de até 1000000)
- **Verificação de consistência**: validar registros existentes contra regras de schema atualizadas
- **Importação em massa**: validar arquivos CSV/JSON com milhares de entradas

### Como funciona

1. A thread principal divide os itens em chunks
2. Cada worker thread recebe um chunk + schema serializado
3. Workers compilam o schema localmente e validam seu chunk
4. Os valores já convertidos pelo `create()` (ex.: `FCurrency` em centavos) e os detalhes de erros são enviados de volta para a thread principal
5. A thread principal reconstrói as instâncias de TypeField via `assign()`, sem repetir as regras de validação

### Notas importantes

- O tipo de retorno é `IBatchCreateResult | Promise<IBatchCreateResult>` — use `await` nos dois modos
- O modo paralelo retorna uma `Promise`
- O resultado é o mesmo do modo sequencial: objetos aninhados, arrays, mapas, `validate` por campo e as opções de `TypeField.configure()` valem também nos workers
- Só os TypeFields do TyForge podem ser enviados a um worker. Se o schema usa uma classe própria (TypeField, Value Object ou Entity), o lote inteiro é validado em modo sequencial
- O modo sequencial (padrão) retorna de forma síncrona
- Cada chunk usa um worker novo, que compila o schema independentemente
- Worker threads requerem Node.js 24+
- Se um worker falhar ou estourar o `workerTimeout`, o lote inteiro é validado em modo sequencial
