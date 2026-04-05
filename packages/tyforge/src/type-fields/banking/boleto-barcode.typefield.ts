import {
  TypeField,
  TValidationLevel,
} from "@tyforge/type-fields/_base/type-field.base";
import { ITypeFieldConfig } from "@tyforge/type-fields/_base/type-field.config";
import { Result, ok, err, isFailure, OK_TRUE } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { TypeGuard } from "@tyforge/tools/type_guard";

export type TBoletoBarcode = string;
export type TBoletoBarcodFormatted = string;

const DIGITS_44_REGEX = /^\d{44}$/;

export class FBoletoBarcode extends TypeField<
  TBoletoBarcode,
  TBoletoBarcodFormatted
> {
  override readonly typeInference = "FBoletoBarcode";

  override readonly config: ITypeFieldConfig<TBoletoBarcode> = {
    jsonSchemaType: "string",
    minLength: 44,
    maxLength: 44,
    serializeAsString: false,
  };

  private constructor(value: TBoletoBarcode, fieldPath: string) {
    super(value, fieldPath);
  }

  // Boleto bancário mod 11 (weights 2-9 cycling)
  private static validateCheckDigit(barcode: string): boolean {
    const payload = barcode.substring(0, 4) + barcode.substring(5);
    let sum = 0;
    let weight = 2;
    for (let i = payload.length - 1; i >= 0; i--) {
      sum += Number(payload[i]) * weight;
      weight = weight === 9 ? 2 : weight + 1;
    }
    const remainder = sum % 11;
    const expected =
      remainder === 0 || remainder === 1 || remainder === 10
        ? 1
        : 11 - remainder;
    return Number(barcode[4]) === expected;
  }

  protected override validateRules(
    value: TBoletoBarcode,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    const base = super.validateRules(value, fieldPath, validateLevel);
    if (!base.success) return base;
    if (validateLevel !== "full") return OK_TRUE;
    if (!DIGITS_44_REGEX.test(value)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "Boleto barcode must be exactly" + " 44 numeric digits",
        ),
      );
    }
    if (!FBoletoBarcode.validateCheckDigit(value)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "Boleto barcode has invalid check digit",
        ),
      );
    }
    return OK_TRUE;
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<TBoletoBarcode, ExceptionValidation> {
    return TypeGuard.isString(value, fieldPath);
  }

  static create<T = TBoletoBarcode>(
    raw: T,
    fieldPath = "BoletoBarcode",
  ): Result<FBoletoBarcode, ExceptionValidation> {
    const typed = FBoletoBarcode.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FBoletoBarcode(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(
    raw: TBoletoBarcode,
    fieldPath = "BoletoBarcode",
  ): FBoletoBarcode {
    const result = this.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TBoletoBarcode>(
    value: T,
    fieldPath = "BoletoBarcode",
  ): Result<FBoletoBarcode, ExceptionValidation> {
    const typed = FBoletoBarcode.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FBoletoBarcode(typed.value, fieldPath);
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

  override formatted(): TBoletoBarcodFormatted {
    const v = this.getValue();
    return TypeField.applyMask(v, [
      5,
      ".",
      5,
      " ",
      5,
      ".",
      6,
      " ",
      5,
      ".",
      6,
      " ",
      1,
      " ",
      14,
    ]);
  }

  override getDescription(): string {
    return (
      "Brazilian boleto barcode" +
      " (44 numeric digits with mod 11 check digit)."
    );
  }

  override getShortDescription(): string {
    return "Boleto barcode";
  }
}
