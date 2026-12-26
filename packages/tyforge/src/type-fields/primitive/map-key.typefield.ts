import { TypeField } from "@tyforge/type-fields/_base/type-field.base";
import type { TValidationLevel } from "@tyforge/type-fields/_base/type-field.base";
import { ITypeFieldConfig } from "@tyforge/type-fields/_base/type-field.config";
import { Result, ok, err, isFailure, OK_TRUE } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { TypeGuard } from "@tyforge/tools/type_guard";

export type TMapKey = string;
export type TMapKeyFormatted = string;

// Unicode control characters: line breaks, tabs, null, escape, etc.
const CONTROL_CHARACTERS = /\p{Cc}/u;

/** Default `keyType` of `isMap` schema fields. */
export class FMapKey extends TypeField<TMapKey, TMapKeyFormatted> {
  override readonly typeInference = "FMapKey";

  override readonly config: ITypeFieldConfig<TMapKey> = {
    jsonSchemaType: "string",
    minLength: 1,
    maxLength: 255,
    serializeAsString: false,
  };

  private constructor(value: TMapKey, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<TMapKey, ExceptionValidation> {
    return TypeGuard.extractString(value, fieldPath);
  }

  static create<T = TMapKey>(
    raw: T,
    fieldPath = "MapKey",
  ): Result<FMapKey, ExceptionValidation> {
    const typed = FMapKey.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FMapKey(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  protected override validateRules(
    value: TMapKey,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    const base = super.validateRules(value, fieldPath, validateLevel);
    if (!base.success) return base;
    if (validateLevel !== "full") return OK_TRUE;

    // Rejected instead of trimmed: the map keeps the original key, and
    // trimming could merge two different keys.
    if (value !== value.trim()) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "A chave não pode ter espaços no início ou no fim.",
        ),
      );
    }
    if (CONTROL_CHARACTERS.test(value)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "A chave não pode ter caracteres de controle.",
        ),
      );
    }
    return OK_TRUE;
  }

  static createOrThrow(raw: TMapKey, fieldPath = "MapKey"): FMapKey {
    const result = this.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TMapKey>(
    value: T,
    fieldPath = "MapKey",
  ): Result<FMapKey, ExceptionValidation> {
    const typed = FMapKey.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FMapKey(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.assignLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  override toString(): string {
    return String(this.getValue());
  }

  override formatted(): string {
    return String(this.getValue());
  }

  override getDescription(): string {
    return (
      "Chave de um campo isMap." +
      " Não aceita espaços nas pontas" +
      " nem caracteres de controle."
    );
  }

  override getShortDescription(): string {
    return "Chave de mapa";
  }
}
