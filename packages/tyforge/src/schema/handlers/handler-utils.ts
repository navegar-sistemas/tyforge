import { err, ok } from "@tyforge/result";
import { TypeGuard } from "@tyforge/tools/type_guard";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import type { Exceptions } from "@tyforge/exceptions/base.exceptions";
import type { Result } from "@tyforge/result";
import type { Creatable, ICompiledField } from "../schema-internal-types";

export function requiredError(path: string): ExceptionValidation {
  return ExceptionValidation.create(path, "Required field missing.");
}

export function shouldUseCreateMethod(
  field: ICompiledField,
  useAssign: boolean,
): boolean {
  return useAssign
    ? field.assignValidateLevel === "full"
    : field.createValidateLevel === "full";
}

export function resolveCreatableMethod(
  creatable: Creatable,
  useCreate: boolean,
): (value: unknown, path: string) => Result<unknown, Exceptions> {
  return (value, path) =>
    !useCreate && creatable.assign
      ? creatable.assign(value, path)
      : creatable.create(value, path);
}

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const MAX_KEY_LABEL_LENGTH = 64;
// Control characters plus the Unicode line and paragraph separators.
const UNSAFE_LABEL_CHARACTERS = /[\p{Cc}\u2028\u2029]/gu;

/** The key comes from the input: it must not forge or flood a log line. */
function keyLabel(key: string): string {
  const label =
    key.length > MAX_KEY_LABEL_LENGTH
      ? `${key.slice(0, MAX_KEY_LABEL_LENGTH)}…`
      : key;
  return label.replace(
    UNSAFE_LABEL_CHARACTERS,
    (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}

/** Validates every key and value of a map field, whatever validates a value. */
export function executeMap(
  field: ICompiledField,
  value: unknown,
  useAssign: boolean,
  props: Record<string, unknown>,
  validateValue: (value: unknown, path: string) => Result<unknown, Exceptions>,
): Result<true, Exceptions> | null {
  if (TypeGuard.isNullish(value)) {
    if (field.required) return err(requiredError(field.path));
    return null;
  }
  if (!TypeGuard.isRecord(value))
    return err(ExceptionValidation.create(field.path, "Expected object."));

  const validateKey = field.keyCreatable
    ? resolveCreatableMethod(
        field.keyCreatable,
        shouldUseCreateMethod(field, useAssign),
      )
    : null;
  const map: Record<string, unknown> = {};

  for (const [mapKey, mapValue] of Object.entries(value)) {
    if (DANGEROUS_KEYS.has(mapKey)) continue;
    const label = keyLabel(mapKey);
    if (validateKey) {
      const keyResult = validateKey(mapKey, `${field.path}.key(${label})`);
      if (!keyResult.success) return keyResult;
    }
    const itemPath = `${field.path}.${label}`;
    if (field.required && TypeGuard.isNullish(mapValue))
      return err(requiredError(itemPath));
    const valueResult = validateValue(mapValue, itemPath);
    if (!valueResult.success) return valueResult;
    map[mapKey] = valueResult.value;
  }

  props[field.key] = map;
  return ok(true);
}
