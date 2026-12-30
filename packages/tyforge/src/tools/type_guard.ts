import { Result, err, ok, OK_TRUE } from "@tyforge/result/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";

export class TypeGuard {
  static isEnumKey<T extends object>(
    enumObj: T,
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    if (typeof value !== "string" && typeof value !== "number") {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "Enum key must be a string or number",
        ),
      );
    }
    return Object.keys(enumObj).includes(
      typeof value === "number" ? value.toString() : value,
    )
      ? OK_TRUE
      : err(ExceptionValidation.create(fieldPath, "Invalid enum key"));
  }

  static isEnumValue<T extends object>(
    enumObj: T,
    value: string | number,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return Object.values(enumObj).includes(value)
      ? OK_TRUE
      : err(ExceptionValidation.create(fieldPath, "Invalid enum value"));
  }

  static isHex(
    value: unknown,
    fieldPath: string,
    length?: number,
  ): Result<true, ExceptionValidation> {
    const val = String(value).toLowerCase();
    const isValid = /^0x[a-f0-9]+$/.test(val);
    if (!isValid) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "O valor deve ser um hexadecimal iniciado por 0x.",
        ),
      );
    }
    if (length && val.length !== length + 2) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `Hexadecimal deve conter ${length} dígitos úteis (sem contar o '0x').`,
        ),
      );
    }
    return OK_TRUE;
  }

  static isEmpty(value: unknown): boolean {
    if (value === null || value === undefined) return true;
    if (typeof value === "string") return value.trim() === "";
    if (Array.isArray(value)) return value.length === 0;
    if (value instanceof Set || value instanceof Map) return value.size === 0;
    if (typeof value === "object") return Object.keys(value).length === 0;
    return false;
  }

  // Variações de inteiros e números
  static isPositiveInteger(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return this.isInteger(value, fieldPath, 0);
  }

  static isNegativeInteger(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return this.isInteger(value, fieldPath, Number.MIN_SAFE_INTEGER, -1);
  }

  static isPositiveNumber(
    value: unknown,
    fieldPath: string,
    decimalPrecision = Infinity,
  ): Result<true, ExceptionValidation> {
    return this.isNumber(
      value,
      fieldPath,
      0,
      Number.MAX_SAFE_INTEGER,
      decimalPrecision,
    );
  }

  static isNegativeNumber(
    value: unknown,
    fieldPath: string,
    decimalPrecision = Infinity,
  ): Result<true, ExceptionValidation> {
    return this.isNumber(
      value,
      fieldPath,
      Number.MIN_SAFE_INTEGER,
      -Number.MIN_VALUE,
      decimalPrecision,
    );
  }

  // Returns the trimmed string. Trimming is intentional — TypeFields expect
  // normalized input without leading/trailing whitespace. Use extractString()
  // for whitespace-preserving validation (sensitive fields like passwords).
  static isString(
    value: unknown,
    fieldPath: string,
    min?: number,
    max?: number,
  ): Result<string, ExceptionValidation> {
    if (typeof value !== "string") {
      return err(
        ExceptionValidation.create(fieldPath, "O valor deve ser uma string."),
      );
    }
    const trimmed = value.trim();
    if (max !== undefined && trimmed.length > max) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `A string deve conter no máximo ${max} caracteres.`,
        ),
      );
    }
    if (min !== undefined && trimmed.length < min) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `A string deve conter no mínimo ${min} caracteres úteis.`,
        ),
      );
    }
    return ok(trimmed);
  }

  static isNumber(
    value: unknown,
    fieldPath: string,
    min = Number.MIN_SAFE_INTEGER,
    max = Number.MAX_SAFE_INTEGER,
    decimalPrecision = Infinity,
  ): Result<true, ExceptionValidation> {
    if (typeof value !== "number" || isNaN(value) || !Number.isFinite(value)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "Value must be a valid finite number.",
        ),
      );
    }
    if (value < min) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `O valor deve ser no mínimo ${min}.`,
        ),
      );
    }
    if (value > max) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `O valor deve ser no máximo ${max}.`,
        ),
      );
    }
    if (TypeGuard.countDecimals(value) > decimalPrecision) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `O valor deve ter no máximo ${decimalPrecision} casas decimais.`,
        ),
      );
    }
    return OK_TRUE;
  }

  // Small numbers are written with an exponent: 1.5e-7 has 8 decimal places.
  static countDecimals(value: number): number {
    if (Number.isInteger(value)) return 0;
    const [mantissa, exponent = "0"] = value.toString().split("e");
    const [, fraction = ""] = mantissa.split(".");
    return Math.max(0, fraction.length - Number(exponent));
  }

  static isInteger(
    value: unknown,
    fieldPath: string,
    min = Number.MIN_SAFE_INTEGER,
    max = Number.MAX_SAFE_INTEGER,
  ): Result<true, ExceptionValidation> {
    if (!Number.isInteger(value)) {
      return err(
        ExceptionValidation.create(fieldPath, "O número deve ser um inteiro."),
      );
    }
    return this.isNumber(value, fieldPath, min, max, 0);
  }

  static isArray(
    value: unknown,
    fieldPath: string,
    min = 0,
    max = Number.MAX_SAFE_INTEGER,
  ): Result<true, ExceptionValidation> {
    if (!Array.isArray(value)) {
      return err(
        ExceptionValidation.create(fieldPath, "O valor deve ser um array."),
      );
    }
    if (value.length < min) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `O array deve conter no mínimo ${min} itens.`,
        ),
      );
    }
    if (value.length > max) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `O array deve conter no máximo ${max} itens.`,
        ),
      );
    }
    return OK_TRUE;
  }

  static isBoolean(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return typeof value === "boolean"
      ? OK_TRUE
      : err(
          ExceptionValidation.create(
            fieldPath,
            "O valor deve ser um booleano.",
          ),
        );
  }

  static isObject(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return TypeGuard.isRecord(value)
      ? OK_TRUE
      : err(
          ExceptionValidation.create(
            fieldPath,
            "O valor deve ser um objeto válido.",
          ),
        );
  }

  // Plain check: runs on every toJSON(), so it must not build an exception.
  static isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  static isCallable(value: unknown): value is Function {
    return TypeGuard.isFunction(value, "").success;
  }

  static isFunction(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return typeof value === "function"
      ? OK_TRUE
      : err(
          ExceptionValidation.create(fieldPath, "O valor deve ser uma função."),
        );
  }

  static isNull(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return value === null
      ? OK_TRUE
      : err(ExceptionValidation.create(fieldPath, "O valor deve ser null."));
  }

  static isUndefined(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return typeof value === "undefined"
      ? OK_TRUE
      : err(
          ExceptionValidation.create(fieldPath, "O valor deve ser undefined."),
        );
  }

  static isDate(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return value instanceof Date && !isNaN(value.getTime())
      ? OK_TRUE
      : err(
          ExceptionValidation.create(
            fieldPath,
            "O valor deve ser uma data válida.",
          ),
        );
  }

  static isRegExp(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return value instanceof RegExp
      ? OK_TRUE
      : err(
          ExceptionValidation.create(
            fieldPath,
            "O valor deve ser uma expressão regular.",
          ),
        );
  }

  static isSymbol(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return typeof value === "symbol"
      ? OK_TRUE
      : err(
          ExceptionValidation.create(fieldPath, "O valor deve ser um símbolo."),
        );
  }

  static isBigInt(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return typeof value === "bigint"
      ? OK_TRUE
      : err(
          ExceptionValidation.create(fieldPath, "O valor deve ser um bigint."),
        );
  }

  static isSet(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return value instanceof Set
      ? OK_TRUE
      : err(ExceptionValidation.create(fieldPath, "O valor deve ser um Set."));
  }

  static isMap(
    value: unknown,
    fieldPath: string,
  ): Result<true, ExceptionValidation> {
    return value instanceof Map
      ? OK_TRUE
      : err(ExceptionValidation.create(fieldPath, "O valor deve ser um Map."));
  }

  static extractBoolean(
    value: unknown,
    fieldPath: string,
  ): Result<boolean, ExceptionValidation> {
    if (typeof value !== "boolean") {
      return err(
        ExceptionValidation.create(fieldPath, "O valor deve ser um booleano."),
      );
    }
    return ok(value);
  }

  static extractArray(
    value: unknown,
    fieldPath: string,
    min = 0,
    max = Number.MAX_SAFE_INTEGER,
  ): Result<unknown[], ExceptionValidation> {
    if (!Array.isArray(value)) {
      return err(
        ExceptionValidation.create(fieldPath, "O valor deve ser um array."),
      );
    }
    if (value.length < min) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `O array deve conter no mínimo ${min} itens.`,
        ),
      );
    }
    if (value.length > max) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `O array deve conter no máximo ${max} itens.`,
        ),
      );
    }
    return ok(value);
  }

  static extractString(
    value: unknown,
    fieldPath: string,
  ): Result<string, ExceptionValidation> {
    if (typeof value !== "string") {
      return err(
        ExceptionValidation.create(fieldPath, "O valor deve ser uma string."),
      );
    }
    return ok(value);
  }

  static extractNumber(
    value: unknown,
    fieldPath: string,
    min = Number.MIN_SAFE_INTEGER,
    max = Number.MAX_SAFE_INTEGER,
  ): Result<number, ExceptionValidation> {
    if (typeof value !== "number" || isNaN(value)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "O valor deve ser um número válido.",
        ),
      );
    }
    if (!Number.isFinite(value)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "O valor deve ser um número finito.",
        ),
      );
    }
    if (value < min) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `O valor deve ser no mínimo ${min}.`,
        ),
      );
    }
    if (value > max) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          `O valor deve ser no máximo ${max}.`,
        ),
      );
    }
    return ok(value);
  }

  static isNullish(value: unknown): value is null | undefined {
    return value === undefined || value === null;
  }
}
