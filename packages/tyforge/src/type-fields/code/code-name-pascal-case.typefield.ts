import { TypeField } from "@tyforge/type-fields/_base/type-field.base";
import { Result, err, isFailure } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { FCodeName } from "./code-name.typefield";

export type TCodeNamePascalCase = string;
export type TCodeNamePascalCaseFormatted = string;

export class FCodeNamePascalCase extends FCodeName {
  override readonly typeInference = "FCodeNamePascalCase";

  protected override readonly pattern = /^[A-Z][A-Za-z0-9]*$/;
  protected override readonly patternDescription =
    "PascalCase, with only ASCII letters and digits";

  private constructor(value: TCodeNamePascalCase, fieldPath: string) {
    super(value, fieldPath);
  }

  static create<T = TCodeNamePascalCase>(
    raw: T,
    fieldPath = "CodeNamePascalCase",
  ): Result<FCodeNamePascalCase, ExceptionValidation> {
    const typed = FCodeNamePascalCase.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FCodeNamePascalCase(typed.value, fieldPath);
    return FCodeName.validated(instance, TypeField.createLevel);
  }

  static createOrThrow(
    raw: TCodeNamePascalCase,
    fieldPath = "CodeNamePascalCase",
  ): FCodeNamePascalCase {
    const result = FCodeNamePascalCase.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TCodeNamePascalCase>(
    value: T,
    fieldPath = "CodeNamePascalCase",
  ): Result<FCodeNamePascalCase, ExceptionValidation> {
    const typed = FCodeNamePascalCase.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FCodeNamePascalCase(typed.value, fieldPath);
    return FCodeName.validated(instance, TypeField.assignLevel);
  }

  override getDescription(): string {
    return (
      "Code name in PascalCase, such as a class or type name. " +
      "Reserved words are not allowed."
    );
  }

  override getShortDescription(): string {
    return "PascalCase name";
  }
}
