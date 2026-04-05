import {
  TypeField,
  TValidationLevel,
} from "@tyforge/type-fields/_base/type-field.base";
import { ITypeFieldConfig } from "@tyforge/type-fields/_base/type-field.config";
import { Result, ok, err, isFailure, OK_TRUE } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { TypeGuard } from "@tyforge/tools/type_guard";

export type TPhoneNumber = string;
export type TPhoneNumberFormatted = string;

const DIGITS_ONLY_REGEX = /^\d+$/;
const BR_MOBILE_REGEX = /^\d{2}9\d{8}$/;
const BR_LANDLINE_REGEX = /^\d{2}[2-5]\d{7}$/;
const US_PHONE_REGEX = /^\d{10}$/;

export class FPhoneNumber extends TypeField<
  TPhoneNumber,
  TPhoneNumberFormatted
> {
  override readonly typeInference = "FPhoneNumber";

  override readonly config: ITypeFieldConfig<TPhoneNumber> = {
    jsonSchemaType: "string",
    minLength: 10,
    maxLength: 11,
    serializeAsString: false,
  };

  private constructor(value: TPhoneNumber, fieldPath: string) {
    super(value, fieldPath);
  }

  protected override validateRules(
    value: TPhoneNumber,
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
          "Phone number must contain only digits",
        ),
      );
    }
    switch (TypeField.localeRegion) {
      case "br":
        if (!BR_MOBILE_REGEX.test(value) && !BR_LANDLINE_REGEX.test(value)) {
          return err(
            ExceptionValidation.create(
              fieldPath,
              "Brazilian phone must be" +
                " 10 digits (landline) or" +
                " 11 digits (mobile with 9 prefix)",
            ),
          );
        }
        break;
      case "us":
        if (!US_PHONE_REGEX.test(value)) {
          return err(
            ExceptionValidation.create(
              fieldPath,
              "US phone must be exactly 10 digits",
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
  ): Result<TPhoneNumber, ExceptionValidation> {
    return TypeGuard.isString(value, fieldPath);
  }

  static create<T = TPhoneNumber>(
    raw: T,
    fieldPath = "PhoneNumber",
  ): Result<FPhoneNumber, ExceptionValidation> {
    const typed = FPhoneNumber.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FPhoneNumber(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(
    raw: TPhoneNumber,
    fieldPath = "PhoneNumber",
  ): FPhoneNumber {
    const result = this.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TPhoneNumber>(
    value: T,
    fieldPath = "PhoneNumber",
  ): Result<FPhoneNumber, ExceptionValidation> {
    const typed = FPhoneNumber.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FPhoneNumber(typed.value, fieldPath);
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

  override formatted(): TPhoneNumberFormatted {
    const v = this.getValue();
    switch (TypeField.localeRegion) {
      case "br":
        if (v.length === 11) {
          return TypeField.applyMask(v, ["(", 2, ") ", 5, "-", 4]);
        }
        return TypeField.applyMask(v, ["(", 2, ") ", 4, "-", 4]);
      case "us":
        return TypeField.applyMask(v, ["(", 3, ") ", 3, "-", 4]);
      default:
        TypeField.assertNeverLocale(TypeField.localeRegion);
    }
  }

  override getDescription(): string {
    return (
      "Phone number (digits only, no country code)." +
      " Locale-aware: BR mobile (11 digits)" +
      " or landline (10 digits)," +
      " US (10 digits)."
    );
  }

  override getShortDescription(): string {
    return "Phone number";
  }
}
