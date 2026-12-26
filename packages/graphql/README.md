# @tyforge/graphql

Type-safe GraphQL client with Result pattern, introspection blocking, and exception mapping for [TyForge](https://github.com/navegar-sistemas/tyforge).

## Installation

```bash
npm install @tyforge/graphql tyforge
```

## Usage

```typescript
import { ServiceGraphQL } from "@tyforge/graphql";
import { ok } from "tyforge/result";
import { FString, FUrlOrigin } from "tyforge/type-fields";

class MyGraphQL extends ServiceGraphQL {
  protected readonly _classInfo = { name: "MyGraphQL", version: "1.0.0", description: "GraphQL client" };
  readonly endpoint = FUrlOrigin.createOrThrow("https://api.example.com/graphql");

  protected async getAuthHeaders() {
    return ok({ "Authorization": FString.createOrThrow("Bearer token") });
  }
}
```

## Security

- Introspection query blocking
- SSRF protection: `FUrlOrigin` rejects private IP literals. DNS rebinding detection is opt-in: `validateEndpointDns()` accepts every host by default, so override it with `ToolNetworkSecurity.resolveAndValidate()` from `tyforge/tools/network-security`
- Prototype pollution protection in variables
- Sanitization depth limit (50 levels)
- Redirect blocking (`redirect: "error"`)
- Timeout validation (1-300000ms)

## License

MIT
