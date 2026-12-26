import * as typeFields from "@tyforge/type-fields";
import { TypeGuard } from "@tyforge/tools/type_guard";
import type { IFieldConfig, ISchema, SchemaEntry } from "./schema-types";

type TFieldType = IFieldConfig["type"];
type TKeyType = NonNullable<IFieldConfig["keyType"]>;

/** A class cannot cross a thread boundary, so its registry name is sent. */
type TEncodedType =
  | { kind: "typeField"; name: string }
  | { kind: "schema"; schema: TEncodedSchema };

interface IEncodedField {
  type: TEncodedType;
  required?: boolean;
  validate?: IFieldConfig["validate"];
  shape: "single" | "array" | "map";
  keyType?: string;
}

/** Pairs instead of an object, so that no key can reach a prototype. */
export type TEncodedSchema = [key: string, field: IEncodedField][];

const REGISTRY: ReadonlyMap<string, unknown> = new Map<string, unknown>(
  Object.entries(typeFields),
);

function isCreatable(value: unknown): value is TKeyType {
  return (
    TypeGuard.isCallable(value) &&
    "create" in value &&
    TypeGuard.isCallable(value.create)
  );
}

function isNestedSchema(type: TFieldType): type is ISchema {
  return !("create" in type && TypeGuard.isCallable(type.create));
}

function isFieldConfig(entry: SchemaEntry): entry is IFieldConfig {
  return !Array.isArray(entry) && "type" in entry;
}

/**
 * Compares the class and not only its name: a custom class called "FString"
 * must not be replaced by the TyForge one.
 */
function encodeClass(fieldClass: unknown, path: string): string {
  if (TypeGuard.isCallable(fieldClass)) {
    const { name } = fieldClass;
    if (REGISTRY.get(name) === fieldClass) return name;
  }
  throw new Error(`Only TyForge TypeFields can be sent to a worker: ${path}`);
}

function encodeField(entry: SchemaEntry, path: string): IEncodedField {
  const isShorthand = Array.isArray(entry);
  const field = isShorthand ? entry[0] : entry;
  if (!isFieldConfig(field)) {
    return {
      type: { kind: "schema", schema: encodeSchema(field, path) },
      shape: "single",
    };
  }

  const { type, required, validate } = field;
  const isMap = !isShorthand && field.isMap === true;
  const isArray = isShorthand || field.isArray === true;
  return {
    type: isNestedSchema(type)
      ? { kind: "schema", schema: encodeSchema(type, path) }
      : { kind: "typeField", name: encodeClass(type, path) },
    required,
    validate,
    shape: isMap ? "map" : isArray ? "array" : "single",
    keyType:
      isMap && field.keyType !== undefined
        ? encodeClass(field.keyType, `${path}.keyType`)
        : undefined,
  };
}

/** Throws when the schema uses a class that a worker cannot load. */
export function encodeSchema(schema: ISchema, basePath = ""): TEncodedSchema {
  return Object.entries(schema).map(([key, entry]) => [
    key,
    encodeField(entry, basePath ? `${basePath}.${key}` : key),
  ]);
}

function decodeClass(name: string): TKeyType {
  const fieldClass = REGISTRY.get(name);
  if (!isCreatable(fieldClass)) throw new Error(`Unknown TypeField: ${name}`);
  return fieldClass;
}

function decodeField(field: IEncodedField): IFieldConfig {
  const { required, validate, shape, keyType } = field;
  const type: TFieldType =
    field.type.kind === "schema"
      ? decodeSchema(field.type.schema)
      : decodeClass(field.type.name);
  const base = { type, required, validate };

  if (shape === "array") return { ...base, isArray: true };
  if (shape === "map") {
    return {
      ...base,
      isMap: true,
      keyType: keyType === undefined ? undefined : decodeClass(keyType),
    };
  }
  return base;
}

export function decodeSchema(encoded: TEncodedSchema): ISchema {
  return Object.fromEntries(
    encoded.map(([key, field]) => [key, decodeField(field)]),
  );
}
