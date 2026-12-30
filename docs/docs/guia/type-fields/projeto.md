---
title: TypeFields do projeto
sidebar_position: 9
---

# TypeFields do projeto

Quando nenhum TypeField pronto atende, crie um. Esta página mostra onde ele deve ficar e como definir os próprios limites. Antes, confira no [catálogo](/guia/type-fields/catalogo) se o campo já existe.

## Onde criar

| O campo é | Onde fica | Exemplos |
|-----------|-----------|----------|
| Do seu negócio: só faz sentido no seu domínio | No projeto | Status de um pedido, código de produto, quantidade em estoque |
| Um formato geral: serviria sem mudança a projetos de outras áreas | No TyForge | CPF, CEP, UUID, URL, nome de classe |

Na dúvida, comece pelo projeto. Leve o campo para o TyForge quando as três respostas forem sim:

1. O formato vem de um padrão público ou recorrente (norma, órgão, protocolo), e não de uma decisão do seu negócio?
2. Outro projeto usaria o campo com as mesmas regras, os mesmos limites e o mesmo nome?
3. O nome e as mensagens fazem sentido sem conhecer o seu domínio?

Para levar um campo ao TyForge, siga [Criando TypeFields](/contribuindo/criando-type-fields).

No projeto, use a mesma convenção de nomes: classe com prefixo `F` e arquivo `{nome}.typefield.ts`, como `FOrderStatus` em `order-status.typefield.ts`. O sufixo do arquivo é o que o comando [`tyforge-catalog`](/guia/type-fields/catalogo) procura. Importe tudo de `tyforge`; o alias `@tyforge/*` só existe dentro do repositório do TyForge.

## Limites próprios

Para ter um texto ou número com outro tamanho, mínimo ou máximo, crie um TypeField que estende `TypeField` com o próprio `config`. A classe base aplica os limites do `config`.

Não estenda `FString`, `FInt` nem outro TypeField pronto: o construtor deles é privado, e o TypeScript recusa com o erro TS2675. O `TypeField.configure()` também não serve, porque só trata de níveis de validação e de localidade.

### Texto

Um código de produto com 4 a 12 caracteres:

```typescript title="sku.typefield.ts"
import {
  ExceptionValidation, TypeField, TypeGuard, err, isFailure, ok,
} from "tyforge";
import type { ITypeFieldConfig, Result } from "tyforge";

export type TSku = string;
export type TSkuFormatted = string;

export class FSku extends TypeField<TSku, TSkuFormatted> {
  override readonly typeInference = "FSku";

  override readonly config: ITypeFieldConfig<TSku> = {
    jsonSchemaType: "string",
    serializeAsString: false,
    minLength: 4,
    maxLength: 12,
  };

  private constructor(value: TSku, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<TSku, ExceptionValidation> {
    return TypeGuard.isString(value, fieldPath);
  }

  static create<T = TSku>(
    raw: T,
    fieldPath = "Sku",
  ): Result<FSku, ExceptionValidation> {
    const typed = FSku.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FSku(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(raw: TSku, fieldPath = "Sku"): FSku {
    const result = FSku.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TSku>(
    value: T,
    fieldPath = "Sku",
  ): Result<FSku, ExceptionValidation> {
    const typed = FSku.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FSku(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.assignLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  override formatted(): TSkuFormatted {
    return this.getValue();
  }

  override getDescription(): string {
    return "Product code, from 4 to 12 characters.";
  }

  override getShortDescription(): string {
    return "Product code";
  }
}
```

```typescript
FSku.create("CAM-01").success; // true
FSku.create("CAM").success; // false: menos de 4 caracteres
FSku.create("CAMISETA-AZUL").success; // false: mais de 12 caracteres
```

### Número

Uma quantidade inteira de 0 a 9999. Muda o `config`, que em números tem `min`, `max` e `decimalPrecision`, e o `validateType()`:

```typescript title="stock-quantity.typefield.ts"
import {
  ExceptionValidation, TypeField, TypeGuard, err, isFailure, ok,
} from "tyforge";
import type { ITypeFieldConfig, Result, TFormatTarget } from "tyforge";

export type TStockQuantity = number;
export type TStockQuantityFormatted = string;

export class FStockQuantity extends TypeField<
  TStockQuantity,
  TStockQuantityFormatted
> {
  override readonly typeInference = "FStockQuantity";

  override readonly config: ITypeFieldConfig<TStockQuantity> = {
    jsonSchemaType: "number",
    serializeAsString: false,
    min: 0,
    max: 9999,
    decimalPrecision: 0,
  };

  private constructor(value: TStockQuantity, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<TStockQuantity, ExceptionValidation> {
    return TypeGuard.extractNumber(value, fieldPath);
  }

  static create<T = TStockQuantity>(
    raw: T,
    fieldPath = "StockQuantity",
  ): Result<FStockQuantity, ExceptionValidation> {
    const typed = FStockQuantity.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FStockQuantity(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(
    raw: TStockQuantity,
    fieldPath = "StockQuantity",
  ): FStockQuantity {
    const result = FStockQuantity.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TStockQuantity>(
    value: T,
    fieldPath = "StockQuantity",
  ): Result<FStockQuantity, ExceptionValidation> {
    const typed = FStockQuantity.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FStockQuantity(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.assignLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  override formatted(
    target: TFormatTarget = "display",
  ): TStockQuantityFormatted {
    return TypeField.formatNumber(this.getValue(), undefined, target);
  }

  override getDescription(): string {
    return "Units in stock, from 0 to 9999.";
  }

  override getShortDescription(): string {
    return "Stock quantity";
  }
}
```

```typescript
FStockQuantity.create(0).success; // true
FStockQuantity.create(-1).success; // false: menor que 0
FStockQuantity.create(10000).success; // false: maior que 9999
FStockQuantity.create(1.5).success; // false: tem casa decimal
```

Os limites valem no nível `"full"`, o padrão do `create()`. O `assign()`, usado para dados já persistidos, verifica só o tipo. Veja [Níveis de validação](/guia/type-fields/visao-geral#níveis-de-validação-createlevel--assignlevel).

### Outras regras

- **Formato** (regex, dígito verificador): sobrescreva `validateRules()`, chamando antes `super.validateRules()`. Há um exemplo em [Criando um TypeField customizado](/guia/type-fields/visao-geral#exemplo-criando-um-typefield-customizado).
- **Lista fechada de valores**, como o status de um pedido: use um objeto `O` com `validateEnum`, como em [Enums como TypeField](/contribuindo/criando-type-fields#enums-como-typefield), trocando os imports `@tyforge/...` por `tyforge`.
- **Identificador, data ou nome de código:** as classes abstratas `FIdentifier`, `FDate` e `FCodeName` têm construtor `protected` e foram feitas para ser estendidas.
