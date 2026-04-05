import {
  TypeField,
  TValidationLevel,
} from "@tyforge/type-fields/_base/type-field.base";
import { ITypeFieldConfig } from "@tyforge/type-fields/_base/type-field.config";
import { Result, ok, err, isFailure, OK_TRUE } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { TypeGuard } from "@tyforge/tools/type_guard";

export type TZipCode = string;
export type TZipCodeFormatted = string;

const DIGITS_ONLY_REGEX = /^\d+$/;
const BR_CEP_REGEX = /^\d{8}$/;
const US_ZIP_REGEX = /^\d{5}$/;
const US_ZIP_PLUS4_REGEX = /^\d{9}$/;

export class FZipCode extends TypeField<TZipCode, TZipCodeFormatted> {
  override readonly typeInference = "FZipCode";

  override readonly config: ITypeFieldConfig<TZipCode> = {
    jsonSchemaType: "string",
    minLength: 5,
    maxLength: 9,
    serializeAsString: false,
  };

  private constructor(value: TZipCode, fieldPath: string) {
    super(value, fieldPath);
  }

  protected override validateRules(
    value: TZipCode,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    const base = super.validateRules(value, fieldPath, validateLevel);
    if (!base.success) return base;
    if (validateLevel !== "full") return OK_TRUE;
    if (!DIGITS_ONLY_REGEX.test(value)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "Zip code must contain only numeric digits",
        ),
      );
    }
    switch (TypeField.localeRegion) {
      case "br":
        if (!BR_CEP_REGEX.test(value)) {
          return err(
            ExceptionValidation.create(
              fieldPath,
              "CEP must be exactly 8 numeric digits",
            ),
          );
        }
        break;
      case "us":
        if (!US_ZIP_REGEX.test(value) && !US_ZIP_PLUS4_REGEX.test(value)) {
          return err(
            ExceptionValidation.create(
              fieldPath,
              "ZIP code must be 5 or 9 numeric digits",
            ),
          );
        }
        break;
      default:
        TypeField.assertNeverLocale(TypeField.localeRegion);
    }
    return OK_TRUE;
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<TZipCode, ExceptionValidation> {
    return TypeGuard.isString(value, fieldPath);
  }

  static create<T = TZipCode>(
    raw: T,
    fieldPath = "ZipCode",
  ): Result<FZipCode, ExceptionValidation> {
    const typed = FZipCode.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FZipCode(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(raw: TZipCode, fieldPath = "ZipCode"): FZipCode {
    const result = this.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TZipCode>(
    value: T,
    fieldPath = "ZipCode",
  ): Result<FZipCode, ExceptionValidation> {
    const typed = FZipCode.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FZipCode(typed.value, fieldPath);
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

  override formatted(): TZipCodeFormatted {
    const v = this.getValue();
    switch (TypeField.localeRegion) {
      case "br":
        return TypeField.applyMask(v, [5, "-", 3]);
      case "us":
        if (v.length === 9) {
          return TypeField.applyMask(v, [5, "-", 4]);
        }
        return v;
      default:
        TypeField.assertNeverLocale(TypeField.localeRegion);
    }
  }

  override getDescription(): string {
    return (
      "Postal/zip code (digits only)." +
      " Locale-aware: BR CEP (8 digits)," +
      " US ZIP (5 or 9 digits)."
    );
  }

  override getShortDescription(): string {
    return "Zip code";
  }
}
