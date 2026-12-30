---
title: Datas
sidebar_position: 4
---

# Type Fields — Datas

Type Fields de data encapsulam valores `Date` com formatos ISO 8601 específicos. Todos estendem a classe abstrata `FDate`, que por sua vez estende `TypeField<Date, string>`.

Todos os campos de data aceitam tanto `string` quanto `Date` no método `create()`. O valor é armazenado internamente como `Date` e formatado conforme o formato específico via `toString()`. O método `formatted()` devolve a data no padrão do `localeDisplay` (ex: `01/15/2024` em `us`, `15/01/2024` em `br`), e `formatted("data")` devolve o mesmo que `toString()`.

Todos recusam dias que não existem no mês, considerando os anos bissextos, tanto no `create()` quanto no `assign()`:

```typescript
FDateISODate.create("2026-02-30").success; // false: fevereiro de 2026 tem 28 dias
FDateISODate.create("2026-04-31").success; // false: abril tem 30 dias
FDateISODate.create("2024-02-29").success; // true: 2024 é bissexto
FDateISODate.create("1900-02-29").success; // false: 1900 não é bissexto
```

## Resumo

| Classe | Formato de saída | Exemplo | Arquivo |
|--------|-----------------|---------|---------|
| `FDateTimeISOZMillis` | `YYYY-MM-DDTHH:mm:ss.sssZ` | `2024-01-15T10:30:00.000Z` | `date.typefield.ts` |
| `FDateTimeISOZ` | `YYYY-MM-DDTHH:mm:ss.sssZ` | `2024-01-15T10:30:00.000Z` | `date.typefield.ts` |
| `FDateISODate` | `YYYY-MM-DD` | `2024-01-15` | `date.typefield.ts` |
| `FDateISOCompact` | `YYYYMMDD` | `20240115` | `date.typefield.ts` |
| `FDateTimeISOCompact` | `YYYYMMDDTHHmmss` | `20240115T103000` | `date.typefield.ts` |
| `FDateTimeISOFullCompact` | `YYYYMMDDHHmmss` | `20240115103000` | `date.typefield.ts` |

---

## FDateTimeISOZMillis

Formato ISO 8601 completo com fuso Zulu e milissegundos. É o formato mais preciso disponível.

```typescript
import { FDateTimeISOZMillis } from "tyforge";

// A partir de string
const result = FDateTimeISOZMillis.create("2024-01-15T10:30:00.000Z");
// Result<FDateTimeISOZMillis, ExceptionValidation>

// A partir de Date
const fromDate = FDateTimeISOZMillis.create(new Date());

// Gerar data atual como instância
const agora = FDateTimeISOZMillis.generate();
agora.toString(); // "2024-01-15T10:30:00.000Z"

// Gerar data atual como string (sem wrapper)
const str = FDateTimeISOZMillis.generateToString();
// "2024-01-15T10:30:00.000Z"
```

**Métodos estáticos adicionais:**
- `generate()` — cria instância com `new Date()` atual
- `generateToString(date?)` — retorna string formatada sem criar instância
- `createOrThrow(date)` — recebe um `Date` e lança exceção se a data for inválida

A entrada em string precisa ter os milissegundos e o `Z`; para milissegundos opcionais, use `FDateTimeISOZ`.

---

## FDateTimeISOZ

Formato ISO 8601 UTC. Na entrada os milissegundos são opcionais; a saída sempre os inclui.

```typescript
import { FDateTimeISOZ } from "tyforge";

const result = FDateTimeISOZ.create("2024-01-15T10:30:00Z");
// Result<FDateTimeISOZ, ExceptionValidation>

const data = FDateTimeISOZ.createOrThrow(new Date());
data.toString(); // "2024-01-15T10:30:00.000Z"
```

**Métodos estáticos adicionais:**
- `generateDateString(date?)` — retorna string no formato UTC sem milissegundos

---

## FDateISODate

Formato ISO 8601 somente data (sem componente de hora).

```typescript
import { FDateISODate } from "tyforge";

const result = FDateISODate.create("2024-01-15");
// Result<FDateISODate, ExceptionValidation>

const data = FDateISODate.createOrThrow("2024-01-15");
data.toString(); // "2024-01-15"
```

`FDateISODate` e `FDateISOCompact` representam um dia do calendário, sem fuso: `toString()` e `formatted()` devolvem o mesmo dia em qualquer servidor.

`FDateTimeISOCompact` e `FDateTimeISOFullCompact` usam sempre UTC-3: a leitura, `toString()` e `formatted()` mostram a mesma hora em qualquer servidor.

Em `FDateTimeISOZMillis` e `FDateTimeISOZ`, `toString()` é sempre UTC, mas `formatted()` mostra a hora no fuso do servidor.

---

## FDateISOCompact

Formato ISO 8601 compacto sem separadores.

```typescript
import { FDateISOCompact } from "tyforge";

const result = FDateISOCompact.create("20240115");
// Result<FDateISOCompact, ExceptionValidation>

const data = FDateISOCompact.createOrThrow(new Date());
data.toString(); // "20240115"
```

---

## FDateTimeISOCompact

Formato ISO 8601 compacto com separador `T` e hora.

```typescript
import { FDateTimeISOCompact } from "tyforge";

const result = FDateTimeISOCompact.create("20240115T103000");
// Result<FDateTimeISOCompact, ExceptionValidation>
```

A entrada também aceita a hora com separadores (`20240115T10:30:00`); a saída é sempre sem eles.

O formato não traz fuso: a leitura e a escrita usam sempre UTC-3 (horário de Brasília), qualquer que seja o fuso do servidor.

---

## FDateTimeISOFullCompact

Formato ISO 8601 totalmente compacto, sem nenhum separador.

```typescript
import { FDateTimeISOFullCompact } from "tyforge";

const result = FDateTimeISOFullCompact.create("20240115103000");
// Result<FDateTimeISOFullCompact, ExceptionValidation>
```

Como em `FDateTimeISOCompact`, a leitura e a escrita usam sempre UTC-3.

---

## Classe base `FDate`

Todas as classes de data estendem `FDate`, que fornece a infraestrutura comum:

```typescript
abstract class FDate extends TypeField<Date, string> {
  // Config compartilhado
  static readonly config: ITypeFieldConfig<Date> = { jsonSchemaType: "Date" };

  // Cada subclasse implementa a formatação e informa se tem hora
  protected abstract formatValue(date: Date): string;
  protected abstract readonly hasTime: boolean;

  // toString() e formatted("data") delegam para formatValue();
  // formatted() usa o localeDisplay
}
```

`getDescription()` e `getShortDescription()` descrevem o formato do campo, não o valor: em `FDateISODate`, devolvem `"Data ISO 8601 sem hora (YYYY-MM-DD)."` e `"Data ISO"`. Para obter a data como texto, use `toString()`.

O `toJSON()` de domain models serializa os campos `FDate` via `toString()`, no formato específico da subclasse. O método `serialize(level, config?)` aceita a configuração `{ date: 'string' | 'date' }`: `'string'` é o padrão e `'date'` mantém o objeto `Date`.
