import {
  TypeField,
  TValidationLevel,
} from "@tyforge/type-fields/_base/type-field.base";
import { ITypeFieldConfig } from "@tyforge/type-fields/_base/type-field.config";
import { Result, ok, err, OK_TRUE } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { TypeGuard } from "@tyforge/tools/type_guard";

export type TCodeName = string;
export type TCodeNameFormatted = string;

const RESERVED_WORDS: ReadonlySet<string> = new Set([
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "implements",
  "import",
  "in",
  "instanceof",
  "interface",
  "let",
  "new",
  "null",
  "package",
  "private",
  "protected",
  "public",
  "return",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield",
  // Not reserved, but strict mode forbids declaring these two.
  "arguments",
  "eval",
  // A class cannot have a field with this name.
  "constructor",
]);

/**
 * Abstract base for names that become source code. Subclasses define the
 * casing; reserved words are refused in all of them. The comparison is
 * case-sensitive, so `DELETE` is a valid enum key.
 */
export abstract class FCodeName extends TypeField<
  TCodeName,
  TCodeNameFormatted
> {
  override readonly typeInference: string = "FCodeName";

  override readonly config: ITypeFieldConfig<TCodeName> = {
    jsonSchemaType: "string",
    serializeAsString: false,
    minLength: 1,
    maxLength: 255,
  };

  protected abstract readonly pattern: RegExp;
  protected abstract readonly patternDescription: string;

  protected constructor(value: TCodeName, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<TCodeName, ExceptionValidation> {
    return TypeGuard.isString(value, fieldPath);
  }

  protected override validateRules(
    value: TCodeName,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    const base = super.validateRules(value, fieldPath, validateLevel);
    if (!base.success) return base;
    if (validateLevel !== "full") return OK_TRUE;

    if (!this.pattern.test(value)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `Name must be in ${this.patternDescription}.`,
        ),
      );
    }
    if (RESERVED_WORDS.has(value)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `Name must not be the reserved word "${value}".`,
        ),
      );
    }
    return OK_TRUE;
  }

  protected static validated<TInstance extends FCodeName>(
    instance: TInstance,
    validateLevel: TValidationLevel,
  ): Result<TInstance, ExceptionValidation> {
    const rules = instance.validateRules(
      instance.getValue(),
      instance.fieldPath,
      validateLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  override formatted(): TCodeNameFormatted {
    return this.getValue();
  }

  override toString(): string {
    return this.getValue();
  }

  abstract override getDescription(): string;
  abstract override getShortDescription(): string;
}
