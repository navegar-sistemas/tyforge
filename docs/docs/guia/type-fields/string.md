---
title: Strings
sidebar_position: 2
---

# Type Fields — Strings

Type Fields do tipo string encapsulam e validam textos com regras específicas de comprimento, formato e conteúdo.

## Resumo

| Classe | Min | Max | Validação extra | Arquivo |
|--------|-----|-----|-----------------|---------|
| `FString` | 1 | 255 | — | `string.typefield.ts` |
| `FEmail` | 5 | 200 | Regex de email do HTML5 | `email.typefield.ts` |
| `FPassword` | 8 | 128 | Maiúscula + minúscula + dígito + especial + detecção de padrões previsíveis | `password.typefield.ts` |
| `FFullName` | 2 | 140 | — | `full-name.typefield.ts` |
| `FDescription` | 1 | 1000 | — | `description.typefield.ts` |
| `FMapKey` | 1 | 255 | Sem espaços nas pontas + sem caracteres de controle | `map-key.typefield.ts` |
| `FText` | 1 | 4000 | — | `text.typefield.ts` |
| `FBusinessName` | 1 | 100 | — | `business-name.typefield.ts` |
| `FPhoneNumber` | 10 | 11 | Apenas dígitos; `us`: 10 dígitos; `br`: fixo (10) ou celular (11) | `phone-number.typefield.ts` |
| `FZipCode` | 5 | 9 | Apenas dígitos; `us`: 5 ou 9 dígitos; `br`: CEP de 8 dígitos | `zip-code.typefield.ts` |

:::info Espaços nas pontas
Os campos desta página removem os espaços do início e do fim do valor na criação. As exceções são `FPassword`, que preserva o valor exato, e `FMapKey`, que recusa a chave.
:::

---

## FString

Texto genérico sem formatação específica. Aceita qualquer string entre 1 e 255 caracteres.

```typescript
import { FString } from "tyforge";

const result = FString.create("Meu texto");
// Result<FString, ExceptionValidation>

const texto = FString.createOrThrow("Meu texto");
texto.getValue(); // "Meu texto"
```

**Config:**

```typescript
{
  jsonSchemaType: "string",
  minLength: 1,
  maxLength: 255,
}
```

---

## FEmail

Endereço de email válido conforme a regra de email da especificação HTML5. `getValue()` mantém maiúsculas e minúsculas como informadas; o método `formatted()` retorna o valor em lowercase.

```typescript
import { FEmail } from "tyforge";

const result = FEmail.create("Usuario@Email.COM");
// Result<FEmail, ExceptionValidation>

const email = FEmail.createOrThrow("Usuario@Email.COM");
email.getValue();  // "Usuario@Email.COM"
email.formatted(); // "usuario@email.com" (lowercase)
```

**Regras de validação:**
- Comprimento entre 5 e 200 caracteres
- Deve ter o formato `local@domínio` da regra de email do HTML5, que não exige ponto no domínio (`usuario@localhost` é aceito)

---

## FPassword

Senha segura para autenticação de usuários. Exige complexidade mínima (NIST SP 800-63B) e rejeita padrões previsíveis.

```typescript
import { FPassword } from "tyforge";

const result = FPassword.create("Senh@Forte1");
// Result<FPassword, ExceptionValidation>

const senha = FPassword.createOrThrow("Senh@Forte1");
senha.getValue(); // "Senh@Forte1"
```

**Regras de validação:**
- Comprimento entre 8 e 128 caracteres
- Pelo menos uma letra maiúscula (`/[A-Z]/`)
- Pelo menos uma letra minúscula (`/[a-z]/`)
- Pelo menos um dígito (`/[0-9]/`)
- Pelo menos um caractere especial (`/[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/`)
- Rejeita senhas previsíveis (padrões de teclado, dígitos sequenciais, caracteres repetidos)
- Preserva os espaços do início e do fim (sem trim)

### Indicador de força (`getStrength`)

Método estático que retorna o resultado individual de cada regra. Não cria instância — ideal para indicadores de força em tempo real no UI.

```typescript
import { FPassword } from "tyforge";
import type { IPasswordStrength } from "tyforge";

const strength: IPasswordStrength = FPassword.getStrength("Abc1");
// {
//   length: false,     // < 8 chars
//   uppercase: true,   // tem [A-Z]
//   lowercase: true,   // tem [a-z]
//   digit: true,       // tem [0-9]
//   special: false,    // sem caractere especial
// }
```

### Detecção de senhas previsíveis (`isWeak`)

Método estático que detecta senhas que passam as regras individuais mas contêm padrões previsíveis.

```typescript
import { FPassword } from "tyforge";

FPassword.isWeak("Qwerty12!");  // true — padrão de teclado
FPassword.isWeak("Abcd1234!");  // true — dígitos sequenciais
FPassword.isWeak("Abcd4321!");  // true — dígitos descendentes
FPassword.isWeak("aaaa1111");   // true — caracteres repetidos
FPassword.isWeak("K9#mPx2!vR"); // false — sem padrões
```

**Padrões detectados:**
- Caracteres repetidos (≤ 2 caracteres únicos após lowercase)
- Dígitos sequenciais ascendentes: a senha tem 4 ou mais dígitos e todos eles, juntos, formam uma sequência (`1234`, `5678`)
- Dígitos sequenciais descendentes: a mesma regra na ordem inversa (`4321`, `8765`)
- Padrões de teclado: `qwerty`, `qwertz`, `azerty`, `asdfgh`, `zxcvbn`, `!@#$%^`, `1qaz2wsx`, `qazwsx`

---

## FFullName

Nome completo de uma pessoa, incluindo nome e sobrenome.

```typescript
import { FFullName } from "tyforge";

const result = FFullName.create("Maria Silva");
// Result<FFullName, ExceptionValidation>

const nome = FFullName.createOrThrow("Maria Silva");
nome.getValue(); // "Maria Silva"
```

**Regras de validação:**
- Comprimento entre 2 e 140 caracteres

---

## FDescription

Descrição detalhada com capacidade para textos médios.

```typescript
import { FDescription } from "tyforge";

const result = FDescription.create("Descrição do produto com detalhes completos.");
// Result<FDescription, ExceptionValidation>

const desc = FDescription.createOrThrow("Descrição do produto");
desc.getValue(); // "Descrição do produto"
```

**Regras de validação:**
- Comprimento entre 1 e 1000 caracteres

---

## FMapKey

Chave de um campo `isMap`. É o `keyType` padrão dos [mapas](/guia/schema/compile#mapas), então raramente precisa ser usado de forma direta.

```typescript
import { FMapKey } from "tyforge";

FMapKey.create("endereço.principal"); // OK
FMapKey.create(" tema ");             // erro: espaços nas pontas
FMapKey.create("tema\tescuro");       // erro: caractere de controle
```

**Regras de validação:**
- Comprimento entre 1 e 255 caracteres
- Sem espaços no início ou no fim (a chave é recusada, não corrigida)
- Sem caracteres de controle, como quebra de linha, tabulação e nulo

---

## FText

Texto longo sem formatação específica. Ideal para campos de observação, comentários e conteúdo extenso.

```typescript
import { FText } from "tyforge";

const result = FText.create("Texto longo com múltiplos parágrafos...");
// Result<FText, ExceptionValidation>

const texto = FText.createOrThrow("Conteúdo extenso aqui");
texto.getValue(); // "Conteúdo extenso aqui"
```

**Regras de validação:**
- Comprimento entre 1 e 4000 caracteres

---

## FBusinessName

Nome comercial ou razão social de uma empresa. Aceita qualquer string entre 1 e 100 caracteres. Ideal para campos de nome fantasia, razão social ou denominação comercial.

```typescript
import { FBusinessName } from "tyforge";

const result = FBusinessName.create("Navegar Sistemas Ltda");
// Result<FBusinessName, ExceptionValidation>

const nome = FBusinessName.createOrThrow("Tech Solutions Corp");
nome.getValue(); // "Tech Solutions Corp"
```

**Regras de validação:**
- Comprimento entre 1 e 100 caracteres

---

## FPhoneNumber

Número de telefone com DDD (ou código de área), apenas com dígitos e sem o código do país. A regra e a máscara dependem de `TypeField.localeRegion`.

```typescript
import { FPhoneNumber } from "tyforge";

const result = FPhoneNumber.create("2025550123");
// Result<FPhoneNumber, ExceptionValidation>

const telefone = FPhoneNumber.createOrThrow("2025550123");
telefone.getValue();  // "2025550123"
telefone.formatted(); // "(202) 555-0123"
```

### Com locale brasileiro

```typescript
import { FPhoneNumber, TypeField } from "tyforge";

TypeField.configure({ localeRegion: "br" });

const celular = FPhoneNumber.createOrThrow("11999998888");
celular.formatted(); // "(11) 99999-8888"

const fixo = FPhoneNumber.createOrThrow("1133334444");
fixo.formatted(); // "(11) 3333-4444"
```

**Regras de validação:**
- Apenas dígitos numéricos (`/^\d+$/`)
- Locale `us`: exatamente 10 dígitos
- Locale `br`: 11 dígitos com `9` após o DDD (celular) ou 10 dígitos com `2` a `5` após o DDD (fixo)

---

## FZipCode

Código postal, apenas com dígitos. A regra e a máscara dependem de `TypeField.localeRegion`.

```typescript
import { FZipCode } from "tyforge";

const result = FZipCode.create("12345");
// Result<FZipCode, ExceptionValidation>

const zip = FZipCode.createOrThrow("123456789");
zip.getValue();  // "123456789"
zip.formatted(); // "12345-6789"
```

### Com locale brasileiro

```typescript
import { FZipCode, TypeField } from "tyforge";

TypeField.configure({ localeRegion: "br" });

const cep = FZipCode.createOrThrow("01310100");
cep.formatted(); // "01310-100"
```

**Regras de validação:**
- Apenas dígitos numéricos (`/^\d+$/`)
- Locale `us`: exatamente 5 dígitos (ZIP) ou 9 dígitos (ZIP+4)
- Locale `br`: exatamente 8 dígitos (CEP)
