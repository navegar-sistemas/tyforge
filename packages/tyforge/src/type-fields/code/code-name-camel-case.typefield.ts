import { TypeField } from "@tyforge/type-fields/_base/type-field.base";
import { Result, err, isFailure } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { FCodeName } from "./code-name.typefield";

export type TCodeNameCamelCase = string;
export type TCodeNameCamelCaseFormatted = string;

export class FCodeNameCamelCase extends FCodeName {
  override readonly typeInference = "FCodeNameCamelCase";

  protected override readonly pattern = /^[a-z][A-Za-z0-9]*$/;
  protected override readonly patternDescription =
    "camelCase, with only ASCII letters and digits";

  private constructor(value: TCodeNameCamelCase, fieldPath: string) {
    super(value, fieldPath);
  }

  static create<T = TCodeNameCamelCase>(
    raw: T,
    fieldPath = "CodeNameCamelCase",
  ): Result<FCodeNameCamelCase, ExceptionValidation> {
    const typed = FCodeNameCamelCase.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FCodeNameCamelCase(typed.value, fieldPath);
    return FCodeName.validated(instance, TypeField.createLevel);
  }

  static createOrThrow(
    raw: TCodeNameCamelCase,
    fieldPath = "CodeNameCamelCase",
  ): FCodeNameCamelCase {
    const result = FCodeNameCamelCase.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TCodeNameCamelCase>(
    value: T,
    fieldPath = "CodeNameCamelCase",
  ): Result<FCodeNameCamelCase, ExceptionValidation> {
    const typed = FCodeNameCamelCase.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FCodeNameCamelCase(typed.value, fieldPath);
    return FCodeName.validated(instance, TypeField.assignLevel);
  }

  override getDescription(): string {
    return (
      "Code name in camelCase, such as an attribute or method name. " +
      "Reserved words are not allowed."
    );
  }

  override getShortDescription(): string {
    return "camelCase name";
  }
}
