import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { Result, ok, err, isFailure, OK_TRUE } from "@tyforge/result/result";
import { ToolFormattingDateISO8601 } from "@tyforge/tools/formatting/date/date-formatting.tool";
import { ToolParse } from "@tyforge/tools/parse/parse.tool";
import {
  TypeField,
  TValidationLevel,
  TFormatTarget,
} from "../_base/type-field.base";
import { ITypeFieldConfig } from "../_base/type-field.config";

export type TDate = Date;
export type TDateFormatted = string;
export type TfDate = TDateFormatted;

/**
 * Abstract base for Date formats.
 */
export abstract class FDate extends TypeField<TDate, TDateFormatted> {
  /** JSON schema type: Date */
  static readonly config: ITypeFieldConfig<TDate> = { jsonSchemaType: "Date" };
  override get config(): ITypeFieldConfig<TDate> {
    return FDate.config;
  }

  protected constructor(value: TDate, fieldPath: string) {
    super(value, fieldPath);
  }

  protected abstract formatValue(date: Date): string;

  protected abstract readonly hasTime: boolean;

  /** Formats without an offset, which are read and written in UTC-3. */
  protected readonly isUTCMinus3: boolean = false;

  override toString(): string {
    return this.formatValue(this.getValue());
  }
  override getDescription(): string {
    return "Data ISO 8601.";
  }
  override getShortDescription(): string {
    return "Data";
  }

  override formatted(target: TFormatTarget = "display"): TfDate {
    if (target === "data") return this.toString();
    const value = this.getValue();
    const d = this.isUTCMinus3
      ? ToolFormattingDateISO8601.toUTCMinus3(value)
      : value;
    if (this.hasTime) {
      return TypeField.formatDateLocale(d, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: this.isUTCMinus3 ? "UTC" : undefined,
      });
    }
    return TypeField.formatDateLocale(d, {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      timeZone: "UTC",
    });
  }
}

// ============================================================================
// ISO8601 Zulu with milliseconds: YYYY-MM-DDTHH:mm:ss.sssZ
// ============================================================================
const DATE_CONFIG_SERIALIZE: ITypeFieldConfig<TDate> = {
  jsonSchemaType: "Date",
  serializeAsString: false,
};

export class FDateTimeISOZMillis extends FDate {
  override readonly typeInference = "FDateTimeISOZMillis";
  protected readonly hasTime = true;

  override get config(): ITypeFieldConfig<TDate> {
    return DATE_CONFIG_SERIALIZE;
  }

  private constructor(value: TDate, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<Date, ExceptionValidation> {
    const parsed = ToolParse.dateISO8601.parseDateTimeZuluWithMillis(value);
    if (isFailure(parsed))
      return err(ExceptionValidation.create(fieldPath, parsed.error.detail));
    return ok(parsed.value);
  }

  protected override validateRules(
    value: TDate,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    if (validateLevel === "none") return OK_TRUE;
    if (validateLevel === "type")
      return super.validateRules(value, fieldPath, validateLevel);
    const result = FDateTimeISOZMillis.validateType(value, fieldPath);
    if (!result.success) return err(result.error);
    return OK_TRUE;
  }

  protected formatValue = (date: Date): string =>
    ToolFormattingDateISO8601.formatDateTimeUTC(date);

  override getDescription(): string {
    return (
      "Data e hora ISO 8601 em UTC, com milissegundos " +
      "(YYYY-MM-DDTHH:mm:ss.sssZ)."
    );
  }

  override getShortDescription(): string {
    return "Data e hora UTC com milissegundos";
  }

  static create<T = string | Date>(
    raw: T,
    fieldPath = "FDateTimeISOZMillis",
  ): Result<FDateTimeISOZMillis, ExceptionValidation> {
    const typed = FDateTimeISOZMillis.validateType(raw, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateTimeISOZMillis(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(
    date: Date,
    fieldPath = "FDateTimeISOZMillis",
  ): FDateTimeISOZMillis {
    const result = this.create(date, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TDate>(
    value: T,
    fieldPath = "FDateTimeISOZMillis",
  ): Result<FDateTimeISOZMillis, ExceptionValidation> {
    const typed = FDateTimeISOZMillis.validateType(value, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateTimeISOZMillis(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.assignLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static generateToString(date: Date = new Date()): string {
    return date.toISOString();
  }

  static generate(): FDateTimeISOZMillis {
    const result = this.create(new Date());
    if (isFailure(result)) throw result.error;
    return result.value;
  }
}

// ============================================================================
// ISO8601 date (no time): YYYY-MM-DD
// ============================================================================
export class FDateISODate extends FDate {
  override readonly typeInference = "FDateISODate";
  protected readonly hasTime = false;

  override get config(): ITypeFieldConfig<TDate> {
    return DATE_CONFIG_SERIALIZE;
  }

  private constructor(value: TDate, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<Date, ExceptionValidation> {
    const parsed = ToolParse.dateISO8601.parseDate(value);
    if (isFailure(parsed))
      return err(ExceptionValidation.create(fieldPath, parsed.error.detail));
    return ok(parsed.value);
  }

  protected override validateRules(
    value: TDate,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    if (validateLevel === "none") return OK_TRUE;
    if (validateLevel === "type")
      return super.validateRules(value, fieldPath, validateLevel);
    const result = FDateISODate.validateType(value, fieldPath);
    if (!result.success) return err(result.error);
    return OK_TRUE;
  }

  // The value is UTC midnight; ToolFormattingDateISO8601.formatDate shifts to
  // UTC-3 and would return the previous day.
  protected formatValue = (date: Date): string =>
    date.toISOString().slice(0, 10);

  override getDescription(): string {
    return "Data ISO 8601 sem hora (YYYY-MM-DD).";
  }

  override getShortDescription(): string {
    return "Data ISO";
  }

  static create<T = string | Date>(
    raw: T,
    fieldPath = "FDateISODate",
  ): Result<FDateISODate, ExceptionValidation> {
    const typed = FDateISODate.validateType(raw, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateISODate(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(
    raw: string | Date,
    fieldPath = "FDateISODate",
  ): FDateISODate {
    const result = this.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TDate>(
    value: T,
    fieldPath = "FDateISODate",
  ): Result<FDateISODate, ExceptionValidation> {
    const typed = FDateISODate.validateType(value, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateISODate(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.assignLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }
}

// ============================================================================
// ISO8601 without milliseconds (UTC): YYYY-MM-DDTHH:mm:ssZ
// ============================================================================
export class FDateTimeISOZ extends FDate {
  override readonly typeInference = "FDateTimeISOZ";
  protected readonly hasTime = true;

  override get config(): ITypeFieldConfig<TDate> {
    return DATE_CONFIG_SERIALIZE;
  }

  private constructor(value: TDate, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<Date, ExceptionValidation> {
    const parsed = ToolParse.dateISO8601.parseDateTimeUTC(value);
    if (isFailure(parsed))
      return err(ExceptionValidation.create(fieldPath, parsed.error.detail));
    return ok(parsed.value);
  }

  protected override validateRules(
    value: TDate,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    if (validateLevel === "none") return OK_TRUE;
    if (validateLevel === "type")
      return super.validateRules(value, fieldPath, validateLevel);
    const result = FDateTimeISOZ.validateType(value, fieldPath);
    if (!result.success) return err(result.error);
    return OK_TRUE;
  }

  protected formatValue = (date: Date): string =>
    ToolFormattingDateISO8601.formatDateTimeUTC(date);

  override getDescription(): string {
    return "Data e hora ISO 8601 em UTC (YYYY-MM-DDTHH:mm:ssZ).";
  }

  override getShortDescription(): string {
    return "Data e hora UTC";
  }

  static create<T = string | Date>(
    raw: T,
    fieldPath = "FDateTimeISOZ",
  ): Result<FDateTimeISOZ, ExceptionValidation> {
    const typed = FDateTimeISOZ.validateType(raw, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateTimeISOZ(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(
    raw: string | Date,
    fieldPath = "FDateTimeISOZ",
  ): FDateTimeISOZ {
    const result = this.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TDate>(
    value: T,
    fieldPath = "FDateTimeISOZ",
  ): Result<FDateTimeISOZ, ExceptionValidation> {
    const typed = FDateTimeISOZ.validateType(value, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateTimeISOZ(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.assignLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static generateDateString(date: Date = new Date()): string {
    return date.toISOString().replace(/\.\d{3}Z$/, "Z");
  }
}

// ============================================================================
// ISO8601 compact (YYYYMMDD)
// ============================================================================
export class FDateISOCompact extends FDate {
  override readonly typeInference = "FDateISOCompact";
  protected readonly hasTime = false;

  override get config(): ITypeFieldConfig<TDate> {
    return DATE_CONFIG_SERIALIZE;
  }

  private constructor(value: TDate, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<Date, ExceptionValidation> {
    const parsed = ToolParse.dateISO8601.parseDateCompact(value);
    if (isFailure(parsed))
      return err(ExceptionValidation.create(fieldPath, parsed.error.detail));
    return ok(parsed.value);
  }

  protected override validateRules(
    value: TDate,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    if (validateLevel === "none") return OK_TRUE;
    if (validateLevel === "type")
      return super.validateRules(value, fieldPath, validateLevel);
    const result = FDateISOCompact.validateType(value, fieldPath);
    if (!result.success) return err(result.error);
    return OK_TRUE;
  }

  protected formatValue = (date: Date): string =>
    ToolFormattingDateISO8601.formatDateCompact(date);

  override getDescription(): string {
    return "Data ISO 8601 compacta, sem hora (YYYYMMDD).";
  }

  override getShortDescription(): string {
    return "Data compacta";
  }

  static create<T = string | Date>(
    raw: T,
    fieldPath = "FDateISOCompact",
  ): Result<FDateISOCompact, ExceptionValidation> {
    const typed = FDateISOCompact.validateType(raw, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateISOCompact(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(
    raw: string | Date,
    fieldPath = "FDateISOCompact",
  ): FDateISOCompact {
    const result = this.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TDate>(
    value: T,
    fieldPath = "FDateISOCompact",
  ): Result<FDateISOCompact, ExceptionValidation> {
    const typed = FDateISOCompact.validateType(value, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateISOCompact(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.assignLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }
}

// ============================================================================
// ISO8601 compact with T (YYYYMMDDTHHmmss)
// ============================================================================
export class FDateTimeISOCompact extends FDate {
  override readonly typeInference = "FDateTimeISOCompact";
  protected readonly hasTime = true;
  protected override readonly isUTCMinus3 = true;

  override get config(): ITypeFieldConfig<TDate> {
    return DATE_CONFIG_SERIALIZE;
  }

  private constructor(value: TDate, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<Date, ExceptionValidation> {
    const parsed = ToolParse.dateISO8601.parseDateTimeCompactWithT(value);
    if (isFailure(parsed))
      return err(ExceptionValidation.create(fieldPath, parsed.error.detail));
    return ok(parsed.value);
  }

  protected override validateRules(
    value: TDate,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    if (validateLevel === "none") return OK_TRUE;
    if (validateLevel === "type")
      return super.validateRules(value, fieldPath, validateLevel);
    const result = FDateTimeISOCompact.validateType(value, fieldPath);
    if (!result.success) return err(result.error);
    return OK_TRUE;
  }

  protected formatValue = (date: Date): string =>
    ToolFormattingDateISO8601.formatDateTimeCompactWithT(date);

  override getDescription(): string {
    return "Data e hora ISO 8601 compactas em UTC-3 (YYYYMMDDTHHmmss).";
  }

  override getShortDescription(): string {
    return "Data e hora compactas com T";
  }

  static create<T = string | Date>(
    raw: T,
    fieldPath = "FDateTimeISOCompact",
  ): Result<FDateTimeISOCompact, ExceptionValidation> {
    const typed = FDateTimeISOCompact.validateType(raw, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateTimeISOCompact(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(
    raw: string | Date,
    fieldPath = "FDateTimeISOCompact",
  ): FDateTimeISOCompact {
    const result = this.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TDate>(
    value: T,
    fieldPath = "FDateTimeISOCompact",
  ): Result<FDateTimeISOCompact, ExceptionValidation> {
    const typed = FDateTimeISOCompact.validateType(value, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateTimeISOCompact(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.assignLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }
}

// ============================================================================
// ISO8601 full compact (YYYYMMDDHHmmss)
// ============================================================================
export class FDateTimeISOFullCompact extends FDate {
  override readonly typeInference = "FDateTimeISOFullCompact";
  protected readonly hasTime = true;
  protected override readonly isUTCMinus3 = true;

  override get config(): ITypeFieldConfig<TDate> {
    return DATE_CONFIG_SERIALIZE;
  }

  private constructor(value: TDate, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath: string,
  ): Result<Date, ExceptionValidation> {
    const parsed = ToolParse.dateISO8601.parseDateTimeFullCompact(value);
    if (isFailure(parsed))
      return err(ExceptionValidation.create(fieldPath, parsed.error.detail));
    return ok(parsed.value);
  }

  protected override validateRules(
    value: TDate,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    if (validateLevel === "none") return OK_TRUE;
    if (validateLevel === "type")
      return super.validateRules(value, fieldPath, validateLevel);
    const result = FDateTimeISOFullCompact.validateType(value, fieldPath);
    if (!result.success) return err(result.error);
    return OK_TRUE;
  }

  protected formatValue = (date: Date): string =>
    ToolFormattingDateISO8601.formatDateTimeCompact(date);

  override getDescription(): string {
    return (
      "Data e hora ISO 8601 compactas em UTC-3, sem separadores " +
      "(YYYYMMDDHHmmss)."
    );
  }

  override getShortDescription(): string {
    return "Data e hora compactas";
  }

  static create<T = string | Date>(
    raw: T,
    fieldPath = "FDateTimeISOFullCompact",
  ): Result<FDateTimeISOFullCompact, ExceptionValidation> {
    const typed = FDateTimeISOFullCompact.validateType(raw, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateTimeISOFullCompact(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(
    raw: string | Date,
    fieldPath = "FDateTimeISOFullCompact",
  ): FDateTimeISOFullCompact {
    const result = this.create(raw, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TDate>(
    value: T,
    fieldPath = "FDateTimeISOFullCompact",
  ): Result<FDateTimeISOFullCompact, ExceptionValidation> {
    const typed = FDateTimeISOFullCompact.validateType(value, fieldPath);
    if (!typed.success) return err(typed.error);
    const instance = new FDateTimeISOFullCompact(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.assignLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }
}
