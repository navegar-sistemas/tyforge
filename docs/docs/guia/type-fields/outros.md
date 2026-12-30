---
title: Outros
sidebar_position: 6
---

# Type Fields — Outros

Type Fields complementares para booleanos, objetos JSON, status HTTP, status de aplicação, chaves públicas PEM, URLs e documentos GraphQL.

## Resumo

| Classe | Tipo primitivo | Validação | Arquivo |
|--------|---------------|-----------|---------|
| `FBoolean` | `boolean` | Apenas `true` ou `false` | `boolean.typefield.ts` |
| `FJson` | `Record<string, unknown>` | Objeto (não aceita array nem string) | `json.typefield.ts` |
| `FHttpStatus` | `number` (enum) | Enum `OHttpStatus` | `http-status.typefield.ts` |
| `FAppStatus` | `string` (enum) | `"active"` ou `"inactive"` | `app-status.typefield.ts` |
| `FPublicKeyPem` | `string` | Formato PEM com headers BEGIN/END | `public-key-pem.typefield.ts` |
| `FUrlFull` | `string` | URL `http://` ou `https://` (10 a 2048 caracteres) | `url-full.typefield.ts` |
| `FUrlOrigin` | `string` | URL HTTPS, com HTTP para localhost (10 a 2048 caracteres) | `url-origin.typefield.ts` |
| `FUrlDns` | `string` | Hostname DNS (1 a 253 caracteres) | `url-dns.typefield.ts` |
| `FUrlPath` | `string` | Caminho relativo (1 a 2048 caracteres) | `url-path.typefield.ts` |
| `FUrlQuery` | `string` | Query string (0 a 4096 caracteres) | `url-query.typefield.ts` |
| `FGraphQLDocument` | `string` | Operação GraphQL (1 a 100000 caracteres) | `graphql-document.typefield.ts` |
| `FGraphQLOperationName` | `string` | Identificador GraphQL (1 a 255 caracteres) | `graphql-operation-name.typefield.ts` |

---

## FBoolean

Valor booleano. `create()` e `assign()` aceitam apenas `boolean`; para dados de formulário, `formCreate()` e `formAssign()` convertem a string antes de validar.

```typescript
import { FBoolean } from "tyforge";

const result = FBoolean.create(true);
// Result<FBoolean, ExceptionValidation>

const ativo = FBoolean.createOrThrow(false);
ativo.getValue(); // false

// Conversão a partir de string de formulário
const fromForm = FBoolean.formCreate("true");
// Result com FBoolean de valor true
```

**Valores aceitos por `formCreate()` e `formAssign()`:**
| Entrada | Resultado |
|---------|-----------|
| `true`, `"true"`, `"1"` | `true` |
| `false`, `"false"`, `"0"` | `false` |

As strings ignoram maiúsculas e espaços nas pontas. Qualquer outro valor é rejeitado.

---

## FJson

Objeto JSON genérico (`Record<string, unknown>`). Aceita apenas objetos: arrays e strings JSON são rejeitados.

```typescript
import { FJson } from "tyforge";

// A partir de objeto
const result = FJson.create({ nome: "Maria", idade: 30 });
// Result<FJson, ExceptionValidation>

// Objeto vazio por padrão
const vazio = FJson.createNew();

const json = FJson.createOrThrow({ dados: [1, 2, 3] });
```

**Métodos de instância:**

| Método | Retorno | Descrição |
|--------|---------|-----------|
| `serialize()` | `string` | Serializa para string JSON |
| `getAsString()` | `string` | Igual a `serialize()` |
| `get(key)` | `unknown` | Retorna valor de uma chave |
| `has(key)` | `boolean` | Verifica se chave existe |
| `keys()` | `string[]` | Lista todas as chaves |
| `isEmpty()` | `boolean` | Verifica se objeto está vazio |

```typescript
const json = FJson.createOrThrow({ nome: "Maria", idade: 30 });

json.get("nome");     // "Maria"
json.has("idade");    // true
json.keys();          // ["nome", "idade"]
json.isEmpty();       // false
json.serialize();     // '{"nome":"Maria","idade":30}'
json.formatted();     // JSON formatado com indentação (2 espaços)
```

`getDescription()` e `getShortDescription()` devolvem um texto fixo (`"Objeto JSON com chaves de texto."` e `"Objeto JSON"`), que não depende do conteúdo.

---

## FHttpStatus

Código de status HTTP conforme especificação RFC 7231. Validado contra o enum `OHttpStatus`.

```typescript
import { FHttpStatus, OHttpStatus } from "tyforge";

const result = FHttpStatus.create(OHttpStatus.OK);
// Result<FHttpStatus, ExceptionValidation>

const status = FHttpStatus.createOrThrow(200);
status.getValue(); // 200
```

### Constante `OHttpStatus`

```typescript
export const OHttpStatus = {
  OK: 200,
  CREATED: 201,
  ACCEPTED: 202,
  NO_CONTENT: 204,
  MOVED_PERMANENTLY: 301,
  FOUND: 302,
  NOT_MODIFIED: 304,
  TEMPORARY_REDIRECT: 307,
  PERMANENT_REDIRECT: 308,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
} as const;
```

**Tipos relacionados:**
- `TKeyHttpStatus` — chaves do enum (`"OK"`, `"CREATED"`, etc.)
- `THttpStatus` — valores numéricos do enum (`200`, `201`, etc.)

---

## FAppStatus

Status de uma aplicação no sistema. Aceita apenas os valores `"active"` ou `"inactive"`.

```typescript
import { FAppStatus, OAppStatus } from "tyforge";

const result = FAppStatus.create(OAppStatus.ACTIVE);
// Result<FAppStatus, ExceptionValidation>

// Criar a partir de booleano
const status = FAppStatus.fromBoolean(true);
status.getValue(); // "active"

// Gerar status ativo por padrão
const ativo = FAppStatus.generate();
ativo.getValue(); // "active"

// Verificar se está ativo
ativo.isActive(); // true
```

### Constante `OAppStatus`

```typescript
export const OAppStatus = {
  ACTIVE: "active",
  INACTIVE: "inactive",
} as const;
```

**Métodos estáticos:**
- `fromBoolean(isActive)` — converte booleano para status
- `generate()` — cria instância com status `"active"`

**Métodos de instância:**
- `isActive()` — retorna `true` se o status for `"active"`

---

## FPublicKeyPem

Chave pública no formato PEM (Privacy-Enhanced Mail) para autenticação assimétrica. Valida a presença dos delimitadores e o conteúdo base64.

```typescript
import { FPublicKeyPem } from "tyforge";

const pem = `-----BEGIN PUBLIC KEY-----
MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEbT+rCp1eX0fRG/0ykp1FO93yrSZm
KwvbepqWUBNn9dQM5XjOhlu0/9WzdSF3J42IUbNkGBxFlUAnQcNpw9Yuog==
-----END PUBLIC KEY-----`;

const result = FPublicKeyPem.create(pem);
// Result<FPublicKeyPem, ExceptionValidation>

const chave = FPublicKeyPem.createOrThrow(pem);
chave.formatted(); // string PEM completa
```

**Regras de validação:**
- Comprimento entre 100 e 1000 caracteres
- Deve começar com `-----BEGIN PUBLIC KEY-----` e terminar com `-----END PUBLIC KEY-----`; uma quebra de linha depois do delimitador final é rejeitada
- Conteúdo entre os delimitadores deve ser base64 válido com no mínimo 100 caracteres e comprimento múltiplo de 4

---

## FUrlFull

URL completa, com protocolo.

```typescript
import { FUrlFull } from "tyforge";

const result = FUrlFull.create("https://api.exemplo.com/usuarios?page=1");
// Result<FUrlFull, ExceptionValidation>

const url = FUrlFull.createOrThrow("https://api.exemplo.com/usuarios?page=1");
url.getValue(); // "https://api.exemplo.com/usuarios?page=1"
```

**Regras de validação:**
- Comprimento entre 10 e 2048 caracteres
- Deve começar com `http://` ou `https://`
- Deve ser uma URL válida para `new URL()`

---

## FUrlOrigin

URL base de um serviço externo, para uso em clientes HTTP. Exige HTTPS fora do ambiente local.

```typescript
import { FUrlOrigin } from "tyforge";

const result = FUrlOrigin.create("https://api.exemplo.com");
// Result<FUrlOrigin, ExceptionValidation>

const origem = FUrlOrigin.createOrThrow("https://api.exemplo.com");
origem.getValue(); // "https://api.exemplo.com"
```

**Regras de validação:**
- Comprimento entre 10 e 2048 caracteres
- Deve começar com `https://`; `http://` só é aceito quando o host é exatamente `localhost` ou `127.0.0.1` (`http://localhost.exemplo.com` e `http://localhost@10.0.0.5` são rejeitados)
- Rejeita IPs privados e internos escritos no host, como `https://10.0.0.1`, `https://169.254.169.254`, `https://[fc00::1]` e `https://[::ffff:10.0.0.1]`
- Não resolve DNS: um domínio que aponta para um IP interno não é detectado

---

## FUrlDns

Hostname DNS, sem protocolo, porta ou caminho.

```typescript
import { FUrlDns } from "tyforge";

const result = FUrlDns.create("api.exemplo.com");
// Result<FUrlDns, ExceptionValidation>

const host = FUrlDns.createOrThrow("api.exemplo.com");
host.getValue(); // "api.exemplo.com"
```

**Regras de validação:**
- Comprimento entre 1 e 253 caracteres
- Apenas letras, dígitos, hifens e pontos; cada parte começa e termina com letra ou dígito

---

## FUrlPath

Caminho relativo de uma URL.

```typescript
import { FUrlPath } from "tyforge";

const result = FUrlPath.create("/usuarios/123");
// Result<FUrlPath, ExceptionValidation>

const caminho = FUrlPath.createOrThrow("/usuarios/123");
caminho.getValue(); // "/usuarios/123"
```

**Regras de validação:**
- Comprimento entre 1 e 2048 caracteres
- Rejeita URLs absolutas (`https://...`, `//...`)
- Rejeita travessia de diretório (`../`)
- Rejeita quebras de linha (CRLF) e bytes nulos

---

## FUrlQuery

Query string de uma URL. Aceita string vazia.

```typescript
import { FUrlQuery } from "tyforge";

const result = FUrlQuery.create("page=1&size=20");
// Result<FUrlQuery, ExceptionValidation>

const query = FUrlQuery.createOrThrow("page=1&size=20");
query.getValue(); // "page=1&size=20"
```

**Regras de validação:**
- Comprimento entre 0 e 4096 caracteres
- Rejeita quebras de linha (CRLF) e bytes nulos

---

## FGraphQLDocument

Documento GraphQL com uma operação.

```typescript
import { FGraphQLDocument } from "tyforge";

const result = FGraphQLDocument.create("query GetUser { user { id } }");
// Result<FGraphQLDocument, ExceptionValidation>

const documento = FGraphQLDocument.createOrThrow("query GetUser { user { id } }");
documento.getValue(); // "query GetUser { user { id } }"
```

**Regras de validação:**
- Comprimento entre 1 e 100000 caracteres
- Deve conter `{` e `}`
- Deve conter `query`, `mutation` ou `subscription`, ou começar com `{` (forma abreviada)

---

## FGraphQLOperationName

Nome de uma operação GraphQL.

```typescript
import { FGraphQLOperationName } from "tyforge";

const result = FGraphQLOperationName.create("GetUser");
// Result<FGraphQLOperationName, ExceptionValidation>

const nome = FGraphQLOperationName.createOrThrow("GetUser");
nome.getValue(); // "GetUser"
```

**Regras de validação:**
- Comprimento entre 1 e 255 caracteres
- Apenas letras, dígitos e `_`, sem começar com dígito (`/^[A-Za-z_][A-Za-z0-9_]*$/`)
