import { TypeField } from "@tyforge/type-fields/_base/type-field.base";
import { ITypeFieldConfig } from "@tyforge/type-fields/_base/type-field.config";
import { Result, ok, err, isFailure } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { TypeGuard } from "@tyforge/tools/type_guard";

export const OBankAccountType = {
  CHECKING: "checking",
  SAVINGS: "savings",
  SALARY: "salary",
  PAYMENT: "payment",
} as const;

export type TKeyBankAccountType = keyof typeof OBankAccountType;
export type TBankAccountType = (typeof OBankAccountType)[TKeyBankAccountType];
export type TBankAccountTypeFormatted = string;

export class FBankAccountType extends TypeField<
  TBankAccountType,
  TBankAccountTypeFormatted
> {
  override readonly typeInference = "FBankAccountType";

  override readonly config: ITypeFieldConfig<TBankAccountType> = {
    jsonSchemaType: "string",
    minLength: 1,
    maxLength: 20,
    validateEnum: OBankAccountType,
    serializeAsString: false,
  };

  private constructor(value: TBankAccountType, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<TBankAccountType, ExceptionValidation> {
    const str = TypeGuard.isString(value, fieldPath);
    if (isFailure(str)) return err(str.error);
    return TypeField.resolveEnum(OBankAccountType, str.value, fieldPath);
  }

  static create<T = TBankAccountType>(
    raw: T,
    fieldPath = "BankAccountType",
  ): Result<FBankAccountType, ExceptionValidation> {
    const typed = FBankAccountType.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FBankAccountType(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(
    raw: TBankAccountType,
    fieldPath = "BankAccountType",
  ): FBankAccountType {
    const result = this.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TBankAccountType>(
    value: T,
    fieldPath = "BankAccountType",
  ): Result<FBankAccountType, ExceptionValidation> {
    const typed = FBankAccountType.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FBankAccountType(typed.value, fieldPath);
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

  override formatted(): TBankAccountTypeFormatted {
    return String(this.getValue());
  }

  override getDescription(): string {
    return "Bank account type" + " (checking, savings, salary, payment).";
  }

  override getShortDescription(): string {
    return "Account type";
  }
}
