import {
  TypeField,
  TValidationLevel,
} from "@tyforge/type-fields/_base/type-field.base";
import { ITypeFieldConfig } from "@tyforge/type-fields/_base/type-field.config";
import { Result, ok, err, isFailure, OK_TRUE } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { TypeGuard } from "@tyforge/tools/type_guard";

export type TTransactionPassword = string;
export type TTransactionPasswordFormatted = string;

const DIGITS_REGEX = /^\d+$/;
const SEQUENTIAL_ASC = "0123456789";
const SEQUENTIAL_DESC = "9876543210";

export class FTransactionPassword extends TypeField<
  TTransactionPassword,
  TTransactionPasswordFormatted
> {
  override readonly typeInference = "FTransactionPassword";

  override readonly config: ITypeFieldConfig<TTransactionPassword> = {
    jsonSchemaType: "string",
    minLength: 4,
    maxLength: 8,
    serializeAsString: false,
  };

  private constructor(value: TTransactionPassword, fieldPath: string) {
    super(value, fieldPath);
  }

  protected override validateRules(
    value: TTransactionPassword,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    const base = super.validateRules(value, fieldPath, validateLevel);
    if (!base.success) return base;
    if (validateLevel !== "full") return OK_TRUE;
    if (!DIGITS_REGEX.test(value)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "Transaction password must contain" + " only numeric digits",
        ),
      );
    }
    const unique = new Set(value);
    if (unique.size === 1) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "Transaction password must not have" + " all identical digits",
        ),
      );
    }
    if (SEQUENTIAL_ASC.includes(value) || SEQUENTIAL_DESC.includes(value)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "Transaction password must not be" + " a sequential digit pattern",
        ),
      );
    }
    return OK_TRUE;
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<TTransactionPassword, ExceptionValidation> {
    return TypeGuard.extractString(value, fieldPath);
  }

  static create<T = TTransactionPassword>(
    raw: T,
    fieldPath = "TransactionPassword",
  ): Result<FTransactionPassword, ExceptionValidation> {
    const typed = FTransactionPassword.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FTransactionPassword(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(
    raw: TTransactionPassword,
    fieldPath = "TransactionPassword",
  ): FTransactionPassword {
    const result = this.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TTransactionPassword>(
    value: T,
    fieldPath = "TransactionPassword",
  ): Result<FTransactionPassword, ExceptionValidation> {
    const typed = FTransactionPassword.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FTransactionPassword(typed.value, fieldPath);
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

  override formatted(): TTransactionPasswordFormatted {
    return String(this.getValue());
  }

  override getDescription(): string {
    return (
      "Transaction password (numeric PIN," +
      " 4-8 digits). Rejects all-same digits" +
      " and sequential patterns."
    );
  }

  override getShortDescription(): string {
    return "Transaction password";
  }
}
