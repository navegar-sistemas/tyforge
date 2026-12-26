import type { Result } from "@tyforge/result";
import type { Exceptions } from "@tyforge/exceptions/base.exceptions";
import type { ICompiledField } from "../schema-internal-types";
import type { IFieldHandler } from "./field-handler.interface";
import { executeMap } from "./handler-utils";

export class MapNestedSchemaHandler implements IFieldHandler {
  execute(
    field: ICompiledField,
    value: unknown,
    useAssign: boolean,
    mode: "create" | "assign",
    props: Record<string, unknown>,
  ): Result<true, Exceptions> | null {
    const { nestedValidator } = field;
    if (!nestedValidator) return null;
    return executeMap(field, value, useAssign, props, (item, path) =>
      nestedValidator.execute(item, path, mode),
    );
  }
}
