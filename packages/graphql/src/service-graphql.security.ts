import { Result, ok, err, isFailure } from "tyforge/result";
import { Exceptions } from "tyforge/exceptions";
import { TypeGuard } from "tyforge/tools";
import type { FGraphQLDocument } from "tyforge/type-fields";
import { ExceptionGraphQL } from "./exception-graphql";

// Detects GraphQL introspection fields (__schema, __type)
// to block schema exposure
const INTROSPECTION_REGEX = /\b(__schema|__type)\b/;
// Prototype pollution vectors — must be stripped from user-supplied variables
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const MAX_SANITIZE_DEPTH = 50;

export class ServiceGraphQLSecurity {
  static isIntrospectionQuery(query: FGraphQLDocument): boolean {
    return INTROSPECTION_REGEX.test(query.getValue());
  }

  static sanitizeVariables(
    variables: Record<string, unknown>,
    depth = 0,
  ): Result<Record<string, unknown>, Exceptions> {
    if (depth >= MAX_SANITIZE_DEPTH)
      return ServiceGraphQLSecurity.depthExceeded();
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(variables)) {
      if (DANGEROUS_KEYS.has(key)) continue;
      const nested = ServiceGraphQLSecurity.sanitizeValue(value, depth);
      if (isFailure(nested)) return nested;
      sanitized[key] = nested.value;
    }
    return ok(sanitized);
  }

  private static sanitizeValue(
    value: unknown,
    depth: number,
  ): Result<unknown, Exceptions> {
    if (TypeGuard.isRecord(value)) {
      return ServiceGraphQLSecurity.sanitizeVariables(value, depth + 1);
    }
    if (!Array.isArray(value)) return ok(value);
    if (depth >= MAX_SANITIZE_DEPTH)
      return ServiceGraphQLSecurity.depthExceeded();

    const items: unknown[] = [];
    for (const item of value) {
      // Only an array directly inside another one counts as a new level
      const itemDepth = Array.isArray(item) ? depth + 1 : depth;
      const nested = ServiceGraphQLSecurity.sanitizeValue(item, itemDepth);
      if (isFailure(nested)) return nested;
      items.push(nested.value);
    }
    return ok(items);
  }

  private static depthExceeded(): Result<never, Exceptions> {
    return err(
      ExceptionGraphQL.invalidParams("Variables exceed maximum nesting depth."),
    );
  }
}
