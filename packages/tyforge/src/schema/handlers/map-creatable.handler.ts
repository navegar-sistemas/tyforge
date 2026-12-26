import type { Result } from "@tyforge/result";
import type { Exceptions } from "@tyforge/exceptions/base.exceptions";
import type { ICompiledField } from "../schema-internal-types";
import type { IFieldHandler } from "./field-handler.interface";
import {
  executeMap,
  shouldUseCreateMethod,
  resolveCreatableMethod,
} from "./handler-utils";

export class MapCreatableHandler implements IFieldHandler {
  execute(
    field: ICompiledField,
    value: unknown,
    useAssign: boolean,
    _mode: "create" | "assign",
    props: Record<string, unknown>,
  ): Result<true, Exceptions> | null {
    if (!field.creatable) return null;
    const validateValue = resolveCreatableMethod(
      field.creatable,
      shouldUseCreateMethod(field, useAssign),
    );
    return executeMap(field, value, useAssign, props, validateValue);
  }
}
