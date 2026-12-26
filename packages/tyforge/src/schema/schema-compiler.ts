import { TypeGuard } from "@tyforge/tools/type_guard";
import { TypeField } from "@tyforge/type-fields/_base/type-field.base";
import { FMapKey } from "@tyforge/type-fields/primitive/map-key.typefield";
import type { TValidationLevel } from "@tyforge/type-fields/_base/type-field.base";
import type { Creatable, ICompiledField } from "./schema-internal-types";
import { EFieldKind } from "./schema-internal-types";
import { SchemaRunner } from "./schema-runner";

export class SchemaCompiler {
  /** `forcedLevel` replaces every level of the schema and of TypeField. */
  constructor(
    private readonly maxDepth: number,
    private readonly forcedLevel?: TValidationLevel,
  ) {}

  compile(
    schema: Record<string, unknown>,
    basePath: string,
    depth = 0,
  ): ICompiledField[] {
    if (depth >= this.maxDepth) {
      throw new Error(
        `Schema nesting exceeds maximum depth of ${this.maxDepth} at path: ${basePath}`,
      );
    }

    const fields: ICompiledField[] = [];

    for (const key of Object.keys(schema)) {
      const entry = SchemaCompiler.normalizeArraySyntax(schema[key]);
      const path = basePath ? `${basePath}.${key}` : key;

      if (SchemaCompiler.hasType(entry)) {
        const target = entry.type;
        const isArray = entry.isArray === true;
        const isMap = entry.isMap === true;
        const levels = this.forcedLevel
          ? {
              assignValidateLevel: this.forcedLevel,
              createValidateLevel: this.forcedLevel,
            }
          : SchemaCompiler.extractValidateLevels(entry);

        if (isMap && SchemaCompiler.isCreatable(target)) {
          fields.push(
            SchemaCompiler.buildMapField(key, path, entry, target, levels),
          );
        } else if (SchemaCompiler.isCreatable(target)) {
          fields.push(
            SchemaCompiler.buildCreatableField(
              key,
              path,
              entry,
              target,
              isArray,
              levels,
            ),
          );
        } else if (target && TypeGuard.isRecord(target)) {
          fields.push(
            this.buildNestedField(
              key,
              path,
              entry.required !== false,
              target,
              SchemaCompiler.nestedKind(isArray, isMap),
              depth,
              levels,
              isMap
                ? SchemaCompiler.resolveKeyCreatable(entry.keyType, path)
                : null,
            ),
          );
        }
      } else if (entry && TypeGuard.isRecord(entry)) {
        fields.push(
          this.buildNestedField(
            key,
            path,
            true,
            entry,
            EFieldKind.NestedSchema,
            depth,
            { assignValidateLevel: "type", createValidateLevel: "full" },
            null,
          ),
        );
      }
    }

    return fields;
  }

  private static hasType(entry: unknown): entry is {
    type: unknown;
    required?: boolean;
    isArray?: boolean;
    isMap?: boolean;
    keyType?: unknown;
  } {
    return !!entry && typeof entry === "object" && "type" in entry;
  }

  private static isCreatable(target: unknown): target is Creatable {
    return (
      !!target &&
      (typeof target === "object" || typeof target === "function") &&
      "create" in target &&
      typeof target.create === "function"
    );
  }

  private static nestedKind(isArray: boolean, isMap: boolean): EFieldKind {
    if (isMap) return EFieldKind.MapNestedSchema;
    return isArray ? EFieldKind.ArrayNestedSchema : EFieldKind.NestedSchema;
  }

  private static resolveKeyCreatable(
    keyType: unknown,
    path: string,
  ): Creatable {
    if (keyType === undefined) return FMapKey;
    if (SchemaCompiler.isCreatable(keyType)) return keyType;
    throw new Error(`Invalid keyType at path: ${path}. Expected a TypeField.`);
  }

  private static normalizeArraySyntax(entry: unknown): unknown {
    if (
      Array.isArray(entry) &&
      entry.length > 0 &&
      SchemaCompiler.hasType(entry[0])
    ) {
      const config = entry[0];
      if (typeof config !== "object" || config === null) return entry;
      return { ...config, isArray: true, isMap: false };
    }
    return entry;
  }

  private static extractValidateLevels(entry: unknown): {
    assignValidateLevel: TValidationLevel;
    createValidateLevel: TValidationLevel;
  } {
    const defaults = {
      assignValidateLevel: TypeField.assignLevel,
      createValidateLevel: TypeField.createLevel,
    };
    if (!TypeGuard.isRecord(entry)) return defaults;
    const validate = entry["validate"];
    if (!TypeGuard.isRecord(validate)) return defaults;
    const assign = validate["assign"];
    const create = validate["create"];
    return {
      assignValidateLevel:
        assign === "full" || assign === "type" || assign === "none"
          ? assign
          : TypeField.assignLevel,
      createValidateLevel:
        create === "full" || create === "type" || create === "none"
          ? create
          : TypeField.createLevel,
    };
  }

  private static buildMapField(
    key: string,
    path: string,
    entry: {
      type: unknown;
      required?: boolean;
      isMap?: boolean;
      keyType?: unknown;
    },
    target: Creatable,
    levels: {
      assignValidateLevel: TValidationLevel;
      createValidateLevel: TValidationLevel;
    },
  ): ICompiledField {
    return {
      key,
      path,
      required: entry.required !== false,
      kind: EFieldKind.MapCreatable,
      creatable: target,
      keyCreatable: SchemaCompiler.resolveKeyCreatable(entry.keyType, path),
      nestedValidator: null,
      ...levels,
    };
  }

  private static buildCreatableField(
    key: string,
    path: string,
    entry: { required?: boolean; isArray?: boolean },
    target: Creatable,
    isArray: boolean,
    levels: {
      assignValidateLevel: TValidationLevel;
      createValidateLevel: TValidationLevel;
    },
  ): ICompiledField {
    return {
      key,
      path,
      required: entry.required !== false,
      kind: isArray ? EFieldKind.ArrayCreatable : EFieldKind.Creatable,
      creatable: target,
      keyCreatable: null,
      nestedValidator: null,
      ...levels,
    };
  }

  private buildNestedField(
    key: string,
    path: string,
    required: boolean,
    nestedSchema: Record<string, unknown>,
    kind: EFieldKind,
    depth: number,
    levels: {
      assignValidateLevel: TValidationLevel;
      createValidateLevel: TValidationLevel;
    },
    keyCreatable: Creatable | null,
  ): ICompiledField {
    const runner = new SchemaRunner();
    return {
      key,
      path,
      required,
      kind,
      creatable: null,
      keyCreatable,
      nestedValidator: {
        fields: this.compile(nestedSchema, path, depth + 1),
        execute: runner.createExecuteFn(nestedSchema, this),
      },
      ...levels,
    };
  }
}
