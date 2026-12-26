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
    if (validateKey) {
      const keyResult = validateKey(mapKey, `${field.path}.key(${mapKey})`);
      if (!keyResult.success) return keyResult;
    }
    const itemPath = `${field.path}.${mapKey}`;
    if (field.required && TypeGuard.isNullish(mapValue))
      return err(requiredError(itemPath));
    const valueResult = validateValue(mapValue, itemPath);
    if (!valueResult.success) return valueResult;
    map[mapKey] = valueResult.value;
  }

  props[field.key] = map;
  return ok(true);
}
