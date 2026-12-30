---
title: Visão Geral
sidebar_position: 1
---

# Tools

O TyForge fornece um conjunto de utilitários genéricos reutilizáveis em todo o framework e projetos consumidores. Cada ferramenta resolve um problema específico sem depender de domínio ou framework.

## Ferramentas disponíveis

### TypeGuard

Classe estática para verificação e narrowing de tipos em tempo de execução. Os métodos retornam `Result<T, ExceptionValidation>` ou são type guards nativos do TypeScript; `isEmpty` retorna `boolean`.

**Regra fundamental:** nunca use `typeof` manualmente no projeto. Toda verificação de tipo primitivo deve passar pelo `TypeGuard`.

```typescript
import { TypeGuard } from "tyforge";

const result = TypeGuard.isString(value, "fieldName", 1, 255);
if (result.success) {
  // result.value é a string já com trim
}
```

[Documentação completa do TypeGuard](/guia/tools/type-guard)

### ToolObjectTransform

Utilitário para achatar e desachatar objetos aninhados. Usado internamente pelo linter (`@tyforge/guard`) para validar configs com chaves compostas como `rules.no-any`.

```typescript
import { ToolObjectTransform } from "tyforge";

const obj = { schema: { validate: { create: "full" } } };
const flat = ToolObjectTransform.flatten(obj);
// Map { "schema.validate.create" => "full" }

const restored = ToolObjectTransform.unflatten(flat);
// { schema: { validate: { create: "full" } } }
```

**Métodos:**

| Método | Assinatura | Descrição |
|--------|-----------|-----------|
| `flatten` | `(obj, prefix?, maxDepth?) => Map<string, unknown>` | Achata objeto aninhado em um `Map` com chaves compostas por `.`, até `maxDepth` níveis (padrão: 100) |
| `unflatten` | `(flat) => Record<string, unknown>` | Reconstrói objeto aninhado a partir de um `Map` achatado |

O `unflatten` possui proteção contra chaves perigosas (`__proto__`, `constructor`, `prototype`), ignorando-as silenciosamente.

### ToolCliParser

Parser leve de argumentos de linha de comando. Não depende de bibliotecas externas. Disponível apenas no subpath `tyforge/tools`.

```typescript
import { ToolCliParser } from "tyforge/tools";

const cli = new ToolCliParser(process.argv.slice(2));

cli.hasFlag("--fix");              // boolean
cli.getFlagValue("--format");      // string | undefined
cli.getPositionalArgs();           // string[]
```

**Métodos:**

| Método | Retorno | Descrição |
|--------|---------|-----------|
| `hasFlag(name)` | `boolean` | Verifica se a flag existe nos argumentos |
| `getFlagValue(name)` | `string \| undefined` | Retorna o valor do próximo argumento após a flag |
| `getPositionalArgs()` | `string[]` | Retorna argumentos que não são flags nem valores de flags |

### ToolParse

Leitura de datas ISO 8601 em seus vários formatos, usada pelos TypeFields de data. Os métodos ficam em `ToolParse.dateISO8601` e devolvem um `Result`. Uma data ISO com um dia que não existe no mês, como `2026-02-30`, é recusada.

### ToolFormattingDateISO8601

Formatação de `Date` em strings ISO 8601. `formatDateTimeUTC()` usa UTC; `formatDateTime()`, `formatDate()`, `formatDateTimeCompact()` e `formatDateTimeCompactWithT()` usam UTC-3; `formatDateCompact()` usa a data UTC.

### ToolCompilerLoader

Carrega a API do compilador do TypeScript do projeto, para ferramentas que leem código. Usa o `typescript` 5 ou 6 ou, em projetos com o TypeScript 7, que não traz mais essa API, o `@typescript/typescript6`. É usado pelo `tyforge-catalog` e pelo `tyforge-guard`.

```typescript
import { ToolCompilerLoader } from "tyforge/tools/compiler-loader";

const compiler = await new ToolCompilerLoader().load();
if (!compiler.success) console.error(compiler.error.detail); // diz o que instalar
```

Disponível via subpath `tyforge/tools/compiler-loader` (Node.js only).

### ToolHeaderSecurity

Sanitização de headers HTTP contra CRLF injection e prototype pollution.

```typescript
import { ToolHeaderSecurity } from "tyforge";

const sanitized = ToolHeaderSecurity.sanitizeHeaders({
  "Authorization": "Bearer token",
  "X-Custom\r\nInjected": "value",
});
// Remove caracteres CRLF e null bytes dos headers
// Ignora keys __proto__, constructor, prototype
```

### ToolNetworkSecurity

Resolução DNS e validação contra ranges de IP privados para prevenção de SSRF.

```typescript
import { ToolNetworkSecurity } from "tyforge/tools/network-security";

ToolNetworkSecurity.isPrivateIp("10.0.0.1");     // true
ToolNetworkSecurity.isPrivateIp("169.254.169.254"); // true (cloud metadata)
ToolNetworkSecurity.isPrivateIp("::ffff:10.0.0.1"); // true (IPv4-mapped IPv6)
ToolNetworkSecurity.isPrivateIp("::ffff:a00:1"); // true (o mesmo IP em hexadecimal)
ToolNetworkSecurity.isPrivateIp("fd12::1"); // true (unique local, fc00::/7)

const result = await ToolNetworkSecurity.resolveAndValidate("api.example.com");
// { valid: true, ip: "203.0.113.1" }
```

Disponível via subpath `tyforge/tools/network-security` (Node.js only). Consumidores podem usar em override de `validateEndpointDns()` para adicionar proteção contra DNS rebinding.

## Ferramentas internas

Estas classes são usadas pelo linter e **não** são exportadas pelos pacotes.

### ToolFileDiscovery

Descoberta recursiva de arquivos por extensão ou caminhos específicos. Ignora `node_modules`, `.git` e links simbólicos automaticamente.

| Método | Retorno | Descrição |
|--------|---------|-----------|
| `findByExtension(ext)` | `string[]` | Busca recursiva por extensão no diretório raiz |
| `findByPaths(paths, ext)` | `string[]` | Busca em caminhos específicos (arquivos ou diretórios) dentro do diretório raiz |

O construtor recebe o diretório raiz e, opcionalmente, um array de padrões glob para exclusão (ex: `["**/__tests__/**"]`).

### ToolGit

Utilitário para operações Git simples, usado pelo linter no modo `--staged`.

| Método | Retorno | Descrição |
|--------|---------|-----------|
| `getStagedFiles(ext?)` | `string[]` | Lista arquivos staged (Added, Copied, Modified) da pasta atual, com caminhos relativos a ela, filtrados por extensão |

Usa `git diff --cached --relative --name-only --diff-filter=ACM` internamente. Retorna array vazio se o comando falhar (ex: diretório não é um repositório git).

## Próximos passos

- [TypeGuard](/guia/tools/type-guard) — referência completa de todos os métodos de verificação de tipo
