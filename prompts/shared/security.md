# Security Audit & Hardening com TyForge

Template de prompt para projetos que utilizam TyForge com foco em segurança. Copie este arquivo para a raiz do projeto e ajuste conforme necessário.

## Postura de Segurança

TyForge implementa defense-in-depth: validação em múltiplas camadas, sanitização de input, limites de recursos e proteção contra ataques comuns. Segurança é prioridade absoluta sobre qualquer outra decisão técnica.

## Ordem de Prioridade para Decisões

1. **Segurança** — sempre prioridade máxima, sem exceção
2. **Performance (diferença significativa)** — quando o impacto é mensurável
3. **SOLID / Clean Code / Clean Architecture** — nesta ordem
4. **Performance (diferença insignificante)** — micro-otimizações como desempate

## Camadas de Proteção

### 1. TypeFields — Validação na Fronteira

Toda entrada de dados externa passa por TypeFields antes de entrar no domínio. TypeFields são Value Objects imutáveis com validação estrita.

**TypeFields de segurança disponíveis:**

| TypeField | Validação | Uso |
|-----------|-----------|-----|
| `FPassword` | 8-128 chars, uppercase + lowercase + dígito + especial, rejeita padrões previsíveis, unicode aceito (NIST SP 800-63B) | Senhas de usuário |
| `FBearer` | Prefixo `Bearer `, 100-5000 chars | Tokens de autenticação |
| `FApiKey` | UUID (36 chars; `generate()` cria v4 e `isValid()` exige v4, mas `create()` aceita qualquer versão), `toSafeDisplay()` para logs | Chaves de API |
| `FSignature` | Base64, 64-512 chars | Assinaturas digitais |
| `FTotpSecret` | Base32 (RFC 4648), 16-128 chars | Secrets TOTP/2FA |
| `FTotpCode` | Exatamente 6 dígitos numéricos | Códigos TOTP/2FA |
| `FPublicKeyPem` | PEM com BEGIN/END markers, base64 válido, 100-1000 chars | Chaves públicas ECDSA P-521 |
| `FCertificateThumbprint` | Hex, 40 chars (SHA-1) ou 64 chars (SHA-256) | Thumbprints de certificado |
| `FHashAlgorithm` | Enum: ECDSA_P256_SHA256, ECDSA_P384_SHA384, Ed25519, RSA_PKCS1_SHA256, RSA_PSS_SHA256 | Algoritmos de hash |
| `FUrlOrigin` | HTTPS obrigatório (exceto localhost), bloqueia IPs privados | Endpoints de API |
| `FEmail` | Formato (regex do HTML5), 5-200 chars; não verifica se o domínio existe | E-mails |
| `FDocumentCpf` | Validação de dígitos verificadores | CPF |

**Regras:**
- Nunca aceitar primitivos (`string`, `number`) em boundaries de API — sempre TypeField
- Nunca fazer `JSON.parse()` sem validar com DTO/Schema do TyForge
- Nunca contornar validação com `as` cast ou `!` non-null assertion
- `FPassword`, `FBearer`, `FSignature`, `FPublicKeyPem` preservam whitespace (sem trim) para dados sensíveis

### 2. Schema Expose/Redaction — Controle de Visibilidade

Campos sensíveis nunca vazam acidentalmente em respostas de API:

```typescript
const userSchema = {
  name:     { type: FString },                        // public — sempre visível
  email:    { type: FEmail, expose: "private" },       // private — [REDACTED] em respostas públicas
  password: { type: FPassword, expose: "redacted" },   // redacted — só aparece em serialize("redacted")
} satisfies ISchema;
```

Para a redação funcionar, o domain model ou DTO precisa declarar `protected readonly _schema = userSchema`. Sem `_schema`, `toJSON()` devolve todos os campos.

**Níveis de visibilidade:**

| Nível | `toJSON()` | `serialize("private")` | `serialize("redacted")` |
|-------|-----------|------------------------|--------------------------|
| `public` (default) | Visível | Visível | Visível |
| `"private"` | `[REDACTED]` | Visível | Visível |
| `"redacted"` | `[REDACTED]` | `[REDACTED]` | Visível |

**Regras:**
- Senhas, tokens, secrets, chaves privadas: sempre `expose: "redacted"`
- E-mails, telefones, documentos: `expose: "private"`
- Redação via schema, nunca via override de `toJSON()` no TypeField
- Logs e error handlers devem usar `toJSON()`
- Respostas de API autenticadas podem usar `"private"` — nunca `"redacted"`
- `serialize("redacted")` devolve tudo: usar para persistir (Mapper) ou enviar a um serviço que precisa do valor real — nunca em logs ou respostas ao cliente

### 3. Services — Proteção de Rede

Os services (`ServiceHttp`, `ServiceGraphQL`, `ServiceWebSocket`) implementam proteções automáticas:

#### SSRF Protection

```
FUrlOrigin → HTTPS enforcement → DNS resolution → Private IP blocking → Request
```

- `FUrlOrigin` rejeita HTTP (exceto localhost/127.0.0.1 para dev)
- `ToolNetworkSecurity.resolveAndValidate()` resolve DNS e valida IP contra ranges privados
- `validateEndpointDns()` é chamado antes de cada request (ou conexão WebSocket) nos 3 services, mas a implementação padrão só retorna `true`: no backend, sobrescrever com `ToolNetworkSecurity` (ver "Padrão de Implementação")
- IPs bloqueados: RFC 1918 (10/8, 172.16/12, 192.168/16), link-local (169.254/16, fe80::/10), loopback (127/8, ::1), CGNAT (100.64/10), 0/8, `::`, unique local IPv6 (fc00::/7)
- IPv4 embutido em IPv6 (mapped `::ffff:10.0.0.1`, em decimal ou hexadecimal, compatible `::10.0.0.1` e NAT64 `64:ff9b::/96`) detectado e re-validado contra ranges IPv4

**Nota React Native:** `ToolNetworkSecurity` requer `node:dns` e não está disponível. Em apps mobile, manter o `validateEndpointDns()` padrão (retorna `true`); SSRF é responsabilidade do backend.

#### Header Injection Protection

`ToolHeaderSecurity.sanitizeHeaders()` aplicado em todos os services:

- Remove CRLF (`\r\n`) e null bytes (`\0`) de keys e values
- Bloqueia keys de prototype pollution: `__proto__`, `constructor`, `prototype`
- Aplicado automaticamente — nunca bypassar

#### Redirect Protection

- HTTP e GraphQL usam `redirect: "error"` no fetch
- Rejeita todos os redirects automaticamente — previne open redirect
- O redirect vira `err()`: no Node.js, `ExceptionHttp.externalApiFailed()` no HTTP e `ExceptionGraphQL.networkError()` no GraphQL (`ExceptionHttp.unsafeEndpoint()` só quando a mensagem do `TypeError` contém "redirect")

#### Response Size Limits

- HTTP: `MAX_RESPONSE_BYTES = 10485760` (10 MB)
- WebSocket: `MAX_MESSAGE_BYTES = 10485760` (10 MB)
- Verificado antes de parsing — previne memory exhaustion e decompression bombs
- HTTP verifica `content-length` header E tamanho real do body

#### Timeout Protection

- Todos os services: `MAX_TIMEOUT_MS = 300000` (5 minutos)
- HTTP e GraphQL: `AbortController` com `setTimeout`; WebSocket: `setTimeout` que fecha o socket se a conexão não abrir
- Timeout é um `FInt` em ms: `{ timeout: FInt.createOrThrow(30000) }` nas opções do HTTP e do WebSocket, `timeout: 30000` no `DtoGraphQLRequest.create()`
- Sem timeout default (consumidor define) — considerar adicionar default para evitar requests eternos

#### Content-Type Validation (HTTP)

- Response com `application/json` → `JSON.parse()`
- Qualquer outro content-type → trata como text
- Request: `application/json;charset=UTF-8` ou `application/x-www-form-urlencoded;charset=UTF-8`

### 4. GraphQL — Proteções Específicas

#### Introspection Blocking

```typescript
// Regex: /\b(__schema|__type)\b/
ServiceGraphQLSecurity.isIntrospectionQuery(query)
```

- Detecta `__schema` e `__type` como word boundaries
- Bloqueia antes de enviar ao servidor — zero network call
- Retorna `ExceptionGraphQL.unsafeQuery()`
- Previne schema enumeration attacks

#### Variable Sanitization

```typescript
ServiceGraphQLSecurity.sanitizeVariables(vars)
```

- Remove `__proto__`, `constructor`, `prototype` recursivamente
- `MAX_SANITIZE_DEPTH = 50` — previne stack overflow com objetos profundos
- Retorna `err()` se profundidade exceder limite
- Aplicado automaticamente antes de enviar variables ao servidor

#### GraphQL Error Mapping

- `UNAUTHENTICATED` detectado via `extensions.code` OU `message`
- Erros GraphQL mapeados para `ExceptionGraphQL` com operationType (query/mutation)
- HTTP 5xx sem GraphQL errors → `networkError` (servidor fora, proxy error)
- HTTP 4xx sem GraphQL errors → `invalidResponse`
- Data null sem errors → `invalidResponse`

### 5. WebSocket — Proteções Específicas

#### Reconnection com Backoff e Jitter

```
delay = baseDelay * 2^(attempt-1) * jitter
jitter = 0.5 + Math.random() * 0.5
```

- `BASE_RECONNECT_DELAY_MS = 1000`
- `MAX_RECONNECT_DELAY_MS = 30000`
- Jitter previne thundering herd (50-100% do delay base)
- Desligado por padrão: ativar com `reconnect`; tentativas configuráveis via `maxReconnectAttempts` (default 3)

#### Message Sanitization

- `MAX_SANITIZE_DEPTH = 50` para mensagens enviadas e recebidas
- Prototype pollution keys removidos recursivamente
- Mensagens que excedem `MAX_MESSAGE_BYTES` silenciosamente descartadas

### 6. Prototype Pollution — Defesa em Profundidade

Proteção aplicada em 4 camadas independentes:

| Camada | Implementação | Keys Bloqueadas |
|--------|---------------|-----------------|
| `ToolObjectTransform` | `unflatten()` | `__proto__`, `constructor`, `prototype` |
| `ToolHeaderSecurity` | `sanitizeHeaders()` | `__proto__`, `constructor`, `prototype` |
| `ServiceGraphQLSecurity` | `sanitizeVariables()` | `__proto__`, `constructor`, `prototype` |
| `ServiceWebSocketSecurity` | `sanitizeMessage()` | `__proto__`, `constructor`, `prototype` |

Cada camada opera independentemente — falha em uma não compromete as outras.

### 7. Configuration Security

`loadTyForgeConfig()` valida o path do arquivo de configuração:

- Bloqueia null bytes: `/\0/`
- Bloqueia URLs absolutas: `/^(?:[a-z]+:)?\/\//i`
- Bloqueia path traversal: `/(?:^|[\/\\])\.\.(?:[\/\\]|$)/`
- Whitelist de nomes: apenas `tyforge.config.json` e `tyforge-lint.config.json`
- `fs.realpathSync()` confirma que o arquivo existe — um symlink com nome permitido é seguido, não bloqueado
- Limite de tamanho: `MAX_CONFIG_SIZE = 1048576` (1 MB)
- `JSON.parse()` envolto em try-catch
- Path recusado, JSON malformado ou valor inválido: `loadTyForgeConfig()` retorna os defaults, sem erro. Para receber parte dessas falhas como `Result` (arquivo acima do limite, valor inválido), usar `TyForgeConfig.load()`

### 8. Docker Sandbox

Para execução segura de código em sandbox:

```yaml
# docker-compose.sandbox.yml
deploy:
  resources:
    limits:
      cpus: "4"
      memory: 4G
      pids: 256
    reservations:
      cpus: "1"
      memory: 512M

security_opt:
  - no-new-privileges:true

cap_drop:
  - ALL

tmpfs:
  - /tmp:size=512M

network_mode: bridge
```

- **User isolation**: container roda como user não-root `sandbox`
- **Resource limits**: CPU, memória, PIDs limitados
- **No privilege escalation**: `no-new-privileges:true`
- **Capabilities dropped**: `cap_drop: ALL` — princípio do menor privilégio
- **Filesystem**: `/tmp` montado como tmpfs com limite de 512 MB
- **Network**: bridge mode para isolamento

## Pre-commit Security Checks

O pre-commit executa estas verificações, nesta ordem:

| Check | Tipo | O que verifica |
|-------|------|---------------|
| `CheckTypecheck` | Blocking | Erros de tipo — previne runtime errors |
| `CheckTests` | Blocking | Testes unitários — garante comportamento esperado |
| `CheckFormat` | Blocking | Formatação com Prettier |
| `CheckPublishReady` | Blocking | Versões não duplicadas no npm — previne publish acidental (só na branch de release) |
| `CheckLint` | Blocking | Violações de padrão — inclui regras de segurança |
| `CheckDocsBuild` | Blocking | Build da documentação |
| `CheckDockerBuild` | Blocking | Build da imagem Docker da documentação |
| `CheckDeprecated` | Blocking | Dependências deprecated — possíveis vulnerabilidades |
| `CheckVersions` | Confirmable | Versões desatualizadas, `npm audit`, engine do Node.js, imagens Docker — pede confirmação |

**Adicionalmente:**
- `npm audit` deve ser executado regularmente
- `package-lock.json` sempre commitado: é ele que fixa as versões instaladas. Para exigir versão exata também no `package.json` (sem `^`, `~`, `*`), usar `pinning.strict: true` no `tyforge.config.json`
- Vulnerabilidades conhecidas aparecem no `CheckVersions` e só passam com confirmação explícita

## Proibições de Segurança

- Zero `any` — elimina bypass de type checking
- Zero `as` cast — elimina escape de validação
- Zero `!` non-null assertion — força null checking explícito
- Zero `@ts-ignore` / `@ts-expect-error` — erros de tipo devem ser corrigidos
- Zero `fetch()` direto — usar Services do TyForge com proteções embutidas
- Zero `JSON.parse()` sem schema — usar DTOs com `SchemaBuilder.compile()`
- Zero `typeof` manual — usar `TypeGuard` para narrowing seguro
- Zero HTTP em produção — `FUrlOrigin` garante HTTPS
- Zero IPs privados como endpoint — `FUrlOrigin` bloqueia o IP literal e `ToolNetworkSecurity` o IP resolvido
- Zero headers sem sanitização — `ToolHeaderSecurity` obrigatório
- Zero secrets hardcoded — usar variáveis de ambiente
- Zero `console.log` com dados sensíveis — usar expose/redaction system
- Zero `AsyncStorage`/`localStorage` para tokens — usar secure storage
- Zero `eval()`, `new Function()`, `innerHTML` — injection vectors
- Zero `dangerouslySetInnerHTML` sem sanitização prévia

## Checklist de Security Review

Antes de aprovar qualquer PR:

### Input Validation
- [ ] Todos os inputs externos passam por TypeFields
- [ ] Nenhum primitivo plain em boundaries de API
- [ ] Schemas com `expose` correto para campos sensíveis
- [ ] Variables GraphQL sanitizadas (automático via Service)
- [ ] Headers sanitizados (automático via Service)

### Network Security
- [ ] Endpoints usam HTTPS (`FUrlOrigin`)
- [ ] DNS validation habilitada no backend (override de `validateEndpointDns()`)
- [ ] Redirects bloqueados (`redirect: "error"`)
- [ ] Response size limitada (10 MB default)
- [ ] Timeouts configurados em todas as requests
- [ ] Introspection GraphQL bloqueada

### Data Protection
- [ ] Senhas/tokens com `expose: "redacted"` no schema
- [ ] PII com `expose: "private"` no schema
- [ ] Logs usam `toJSON()`
- [ ] Nenhum dado sensível em URLs/query strings
- [ ] Nenhum dado sensível em error messages voltadas ao usuário

### Authentication
- [ ] Tokens em secure storage (nunca AsyncStorage/localStorage)
- [ ] Token refresh com rotação
- [ ] `getAuthHeaders()` implementado corretamente nos Services
- [ ] Logout limpa todos os stores e caches

### Infrastructure
- [ ] `package-lock.json` commitado (ou `pinning.strict: true`)
- [ ] `npm audit` sem vulnerabilidades críticas/high
- [ ] Docker sandbox com resource limits e `no-new-privileges`
- [ ] Pre-commit hooks habilitados
- [ ] Config files validados (path traversal, tamanho)

## Padrão de Implementação — Service Seguro

```typescript
import { ServiceHttp } from "@tyforge/http";
import {
  FBoolean, FInt, FString, FUrlOrigin, FUrlPath,
} from "tyforge";
import { ok, isFailure } from "tyforge/result";
import type { Result } from "tyforge/result";
import type { Exceptions } from "tyforge/exceptions";

class ApiPagamentos extends ServiceHttp {
  protected readonly _classInfo = { name: "ApiPagamentos", version: "1.0.0", description: "API de pagamentos" };
  readonly endpoint = FUrlOrigin.createOrThrow("https://api.pagamentos.com");

  // Auth headers recuperados de secure storage, nunca hardcoded
  protected async getAuthHeaders(): Promise<Result<Record<string, FString>, Exceptions>> {
    const token = await secureStore.get("auth_token");
    if (!token) return ok({});
    // FString aceita no máximo 255 caracteres
    const authorization = FString.create(`Bearer ${token}`, "Authorization");
    if (isFailure(authorization)) return authorization;
    return ok({ Authorization: authorization.value });
  }

  // Override para habilitar DNS validation no backend (Node.js)
  protected override async validateEndpointDns(): Promise<boolean> {
    const { ToolNetworkSecurity } = await import("tyforge/tools/network-security");
    const hostname = new URL(this.endpoint.getValue()).hostname;
    const result = await ToolNetworkSecurity.resolveAndValidate(hostname);
    return result.valid;
  }

  async criarPagamento(dto: DtoReqCriarPagamento) {
    // DTO já validado por SchemaBuilder — input seguro
    // ServiceHttp aplica: header sanitization, SSRF check, redirect block, response limit, timeout
    // serialize("redacted") envia os valores reais; o DTO direto sairia via toJSON(), com [REDACTED]
    return this.post(
      FUrlPath.createOrThrow("/pagamentos"),
      dto.serialize("redacted"),
      {
        authenticated: FBoolean.createOrThrow(true),
        timeout: FInt.createOrThrow(30000),
      },
    );
  }
}
```

## Vulnerabilidades Conhecidas e Mitigações

| Vulnerabilidade | Vetor | Mitigação TyForge |
|----------------|-------|-------------------|
| SSRF | Request para IP privado | `FUrlOrigin` + `ToolNetworkSecurity` + `validateEndpointDns()` |
| DNS Rebinding | DNS resolve para IP privado após validação | `validateEndpointDns()` antes de cada request reduz a janela, mas não elimina: o `fetch` resolve o DNS de novo |
| Prototype Pollution | `__proto__` em JSON/headers/variables | 4 camadas independentes de sanitização |
| Header Injection | CRLF em headers | `ToolHeaderSecurity` strip CRLF + null bytes |
| Schema Enumeration | GraphQL introspection | `isIntrospectionQuery()` com regex word boundary |
| Open Redirect | HTTP redirect para site malicioso | `redirect: "error"` no HTTP e no GraphQL |
| Memory Exhaustion | Response gigante | Limite de 10 MB no HTTP e no WebSocket, verificado antes de parsing |
| Decompression Bomb | Response comprimida que expande | Size check no body real, não só no header |
| Stack Overflow | Objeto JSON profundamente aninhado | `MAX_SANITIZE_DEPTH = 50` em sanitização recursiva |
| Path Traversal | Config file com `../` | Regex + whitelist de nomes |
| Thundering Herd | Reconexão simultânea de muitos clientes | Exponential backoff com jitter (50-100%) |
| Privilege Escalation | Container com root | User não-root + `no-new-privileges` + `cap_drop: ALL` |
