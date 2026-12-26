import { FDate } from "@tyforge/type-fields/primitive/date.typefield";
import { Class } from "./class.base";
import type {
  ISchema,
  IFieldConfig,
  TExposeLevel,
  SchemaEntry,
} from "@tyforge/schema/schema-types";
import { getVisibilityLevel, OExposeLevel } from "@tyforge/schema/schema-types";
import { TypeGuard } from "@tyforge/tools/type_guard";

const EXPOSE_LEVELS: ReadonlySet<unknown> = new Set(
  Object.values(OExposeLevel),
);

function isExposeLevel(value: unknown): value is TExposeLevel {
  return EXPOSE_LEVELS.has(value);
}

function isFieldConfig(entry: SchemaEntry): entry is IFieldConfig {
  return !Array.isArray(entry) && "type" in entry;
}

// Mirrors SchemaCompiler: a `type` without `create` is a nested schema.
function isNestedSchema(type: IFieldConfig["type"]): type is ISchema {
  return !("create" in type && typeof type.create === "function");
}

function assertType<T>(value: unknown): asserts value is T {
  if (
    value !== null &&
    typeof value !== "object" &&
    typeof value !== "string" &&
    typeof value !== "number" &&
    typeof value !== "boolean"
  ) {
    throw new TypeError(`assertType: unexpected type ${typeof value}`);
  }
}

// Property names cache per prototype to avoid recomputation in serialize()
const propertyNamesCache = new WeakMap<object, string[]>();

export abstract class ClassDomainModels<TProps, TPropsJson> extends Class {
  protected readonly _schema?: ISchema;

  // Objects being serialized above the current value. Static so that the chain
  // survives the serialize() call of a nested domain model.
  private static readonly ancestors = new Set<object>();

  protected constructor() {
    super();
  }

  abstract equals(input: ClassDomainModels<TProps, TPropsJson>): boolean;

  /**
   * Utility function to convert objects with Value Objects to primitives.
   * Reused by serialize and toPrimitives.
   *
   * A circular reference is cut; an instance shared by two fields is kept.
   */
  private static deepUnwrap(
    input: unknown,
    exposeLevel: TExposeLevel,
    config?: { date: `string` | `date` },
  ): unknown {
    if (!input || typeof input !== "object") return input;

    if ("getValue" in input && typeof input.getValue === "function") {
      if (input instanceof FDate && config?.date === `string`) {
        return input.toString();
      }
      return input.getValue();
    }

    const { ancestors } = ClassDomainModels;
    if (ancestors.has(input)) return undefined;

    if (input instanceof ClassDomainModels) {
      return input.serialize(exposeLevel, config);
    }
    if ("toJSON" in input && typeof input.toJSON === "function") {
      return input.toJSON();
    }

    ancestors.add(input);
    try {
      if (Array.isArray(input)) {
        return input.map((item) =>
          ClassDomainModels.deepUnwrap(item, exposeLevel, config),
        );
      }

      const result: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(input)) {
        if (value === undefined) continue;
        result[key] = ClassDomainModels.deepUnwrap(value, exposeLevel, config);
      }
      return result;
    } finally {
      ancestors.delete(input);
    }
  }

  /** Applies the `expose` rules of a schema to already unwrapped values. */
  private static redactFields(
    value: unknown,
    schema: ISchema,
    requestedLevel: number,
  ): unknown {
    if (!TypeGuard.isRecord(value)) return value;

    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      result[key] = Object.hasOwn(schema, key)
        ? ClassDomainModels.redactEntry(item, schema[key], requestedLevel)
        : item;
    }
    return result;
  }

  private static redactEntry(
    value: unknown,
    entry: SchemaEntry,
    requestedLevel: number,
  ): unknown {
    if (value === undefined) return value;

    // `[config]` is the shorthand for an array field.
    const field = Array.isArray(entry) ? entry[0] : entry;
    if (!isFieldConfig(field)) {
      return ClassDomainModels.redactFields(value, field, requestedLevel);
    }
    // An unknown `expose` compares as false, which redacts instead of leaking.
    const isVisible = getVisibilityLevel(field.expose) <= requestedLevel;
    if (!isVisible) return "[REDACTED]";

    const { type } = field;
    if (!isNestedSchema(type)) return value;
    if (Array.isArray(value)) {
      return value.map((item) =>
        ClassDomainModels.redactFields(item, type, requestedLevel),
      );
    }
    if (field.isMap === true && TypeGuard.isRecord(value)) {
      const map: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(value)) {
        map[key] = ClassDomainModels.redactFields(item, type, requestedLevel);
      }
      return map;
    }
    return ClassDomainModels.redactFields(value, type, requestedLevel);
  }

  /**
   * Converts objects with Value Objects to primitive types.
   * Reuses the deepUnwrap logic from serialize.
   */
  static toPrimitives<TInput, TOutput>(
    input: TInput,
    exposeLevel: TExposeLevel,
  ): TOutput {
    const result = ClassDomainModels.deepUnwrap(input, exposeLevel);
    assertType<TOutput>(result);
    return result;
  }

  /**
   * Public output. Takes no level on purpose: JSON.stringify calls
   * toJSON(key), so a property named "redacted" would be read as the level and
   * expose every field.
   */
  public toJSON(): TPropsJson {
    return this.serialize(OExposeLevel.PUBLIC);
  }

  /**
   * `exposeLevel` is required so that the caller always chooses who will see
   * the data: "public" for the end user, "redacted" (every field) to persist.
   * An unknown level counts as "public".
   */
  public serialize(
    exposeLevel: TExposeLevel,
    config: { date: `string` | `date` } = { date: `string` },
  ): TPropsJson {
    const level = isExposeLevel(exposeLevel)
      ? exposeLevel
      : OExposeLevel.PUBLIC;
    const fields: Record<string, unknown> = {};
    const proto = Object.getPrototypeOf(this);

    let allPropertyNames = propertyNamesCache.get(proto);
    if (!allPropertyNames) {
      const ownPropertyNames = Object.getOwnPropertyNames(this);
      const prototypePropertyNames = Object.getOwnPropertyNames(proto);
      allPropertyNames = [
        ...new Set([...ownPropertyNames, ...prototypePropertyNames]),
      ];
      propertyNamesCache.set(proto, allPropertyNames);
    }

    for (const propertyName of allPropertyNames) {
      if (propertyName === "constructor") continue;
      if (propertyName.startsWith("_")) continue;

      const value: unknown = Reflect.get(this, propertyName);

      if (typeof value !== "function" && value !== undefined) {
        fields[propertyName] = value;
      }
    }

    const { ancestors } = ClassDomainModels;
    const added = !ancestors.has(this);
    ancestors.add(this);
    try {
      const unwrapped = ClassDomainModels.deepUnwrap(fields, level, config);
      const result = this._schema
        ? ClassDomainModels.redactFields(
            unwrapped,
            this._schema,
            getVisibilityLevel(level),
          )
        : unwrapped;
      assertType<TPropsJson>(result);
      return result;
    } finally {
      if (added) ancestors.delete(this);
    }
  }
}
