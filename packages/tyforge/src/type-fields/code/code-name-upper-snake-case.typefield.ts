import { TypeField } from "@tyforge/type-fields/_base/type-field.base";
import { Result, err, isFailure } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { FCodeName } from "./code-name.typefield";

export type TCodeNameUpperSnakeCase = string;
export type TCodeNameUpperSnakeCaseFormatted = string;

export class FCodeNameUpperSnakeCase extends FCodeName {
  override readonly typeInference = "FCodeNameUpperSnakeCase";

  protected override readonly pattern = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;
  protected override readonly patternDescription =
    "UPPER_SNAKE_CASE, with only ASCII letters, digits and single underscores";

  private constructor(value: TCodeNameUpperSnakeCase, fieldPath: string) {
    super(value, fieldPath);
  }

  static create<T = TCodeNameUpperSnakeCase>(
    raw: T,
    fieldPath = "CodeNameUpperSnakeCase",
  ): Result<FCodeNameUpperSnakeCase, ExceptionValidation> {
    const typed = FCodeNameUpperSnakeCase.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FCodeNameUpperSnakeCase(typed.value, fieldPath);
    return FCodeName.validated(instance, TypeField.createLevel);
  }

  static createOrThrow(
    raw: TCodeNameUpperSnakeCase,
    fieldPath = "CodeNameUpperSnakeCase",
  ): FCodeNameUpperSnakeCase {
    const result = FCodeNameUpperSnakeCase.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TCodeNameUpperSnakeCase>(
    value: T,
    fieldPath = "CodeNameUpperSnakeCase",
  ): Result<FCodeNameUpperSnakeCase, ExceptionValidation> {
    const typed = FCodeNameUpperSnakeCase.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FCodeNameUpperSnakeCase(typed.value, fieldPath);
    return FCodeName.validated(instance, TypeField.assignLevel);
  }

  override getDescription(): string {
    return (
      "Code name in UPPER_SNAKE_CASE, such as an enum key. " +
      "Reserved words are not allowed."
    );
  }

  override getShortDescription(): string {
    return "UPPER_SNAKE_CASE name";
  }
}
