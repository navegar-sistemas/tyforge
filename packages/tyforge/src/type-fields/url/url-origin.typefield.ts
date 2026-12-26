import { TypeField } from "@tyforge/type-fields/_base/type-field.base";
import { ITypeFieldConfig } from "@tyforge/type-fields/_base/type-field.config";
import { Result, ok, err, isFailure } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { TypeGuard } from "@tyforge/tools/type_guard";
import { ToolIpAddress } from "@tyforge/tools/ip-address.tool";
import type { TValidationLevel } from "@tyforge/type-fields/_base/type-field.base";

const HTTPS_REGEX = /^https:\/\//i;
const HTTP_REGEX = /^http:\/\//i;
// Hosts allowed over plain HTTP, for local development only
const LOCALHOST_HOSTNAMES = new Set(["localhost", "127.0.0.1"]);

export type TUrlOrigin = string;
export type TUrlOriginFormatted = string;

export class FUrlOrigin extends TypeField<TUrlOrigin, TUrlOriginFormatted> {
  override readonly typeInference = "FUrlOrigin";

  override readonly config: ITypeFieldConfig<TUrlOrigin> = {
    jsonSchemaType: "string",
    serializeAsString: false,
    minLength: 10,
    maxLength: 2048,
  };

  private constructor(value: TUrlOrigin, fieldPath: string) {
    super(value, fieldPath);
  }

  static validateType(
    value: unknown,
    fieldPath = "UrlOrigin",
  ): Result<TUrlOrigin, ExceptionValidation> {
    return TypeGuard.isString(value, fieldPath, 10, 2048);
  }

  protected override validateRules(
    value: TUrlOrigin,
    fieldPath: string,
    validateLevel: TValidationLevel = "full",
  ): Result<true, ExceptionValidation> {
    const base = super.validateRules(value, fieldPath, validateLevel);
    if (!base.success) return base;
    if (validateLevel === "none") return ok(true);
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      return err(
        ExceptionValidation.create(fieldPath, "Invalid origin URL format."),
      );
    }
    // Compare the parsed host: a prefix match on the raw string would accept
    // http://localhost.evil.com and http://localhost@10.0.0.5
    const isLocalhost =
      HTTP_REGEX.test(value) && LOCALHOST_HOSTNAMES.has(parsed.hostname);
    if (!HTTPS_REGEX.test(value) && !isLocalhost) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "Origin must use HTTPS" +
            " (or HTTP for localhost/127.0.0.1" +
            " in development).",
        ),
      );
    }
    // Block private/internal IPs to prevent
    // SSRF — localhost exempted for development
    const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
    if (!isLocalhost && ToolIpAddress.isPrivate(hostname)) {
      return err(
        ExceptionValidation.create(
          fieldPath,
          "Private or internal IP addresses are not allowed.",
        ),
      );
    }
    return ok(true);
  }

  static create<T = TUrlOrigin>(
    raw: T,
    fieldPath = "UrlOrigin",
  ): Result<FUrlOrigin, ExceptionValidation> {
    const typed = FUrlOrigin.validateType(raw, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FUrlOrigin(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.createLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  static createOrThrow(value: TUrlOrigin, fieldPath = "UrlOrigin"): FUrlOrigin {
    const result = FUrlOrigin.create(value, fieldPath);
    if (isFailure(result)) throw result.error;
    return result.value;
  }

  static assign<T = TUrlOrigin>(
    value: T,
    fieldPath = "UrlOrigin",
  ): Result<FUrlOrigin, ExceptionValidation> {
    const typed = FUrlOrigin.validateType(value, fieldPath);
    if (isFailure(typed)) return err(typed.error);
    const instance = new FUrlOrigin(typed.value, fieldPath);
    const rules = instance.validateRules(
      typed.value,
      fieldPath,
      TypeField.assignLevel,
    );
    if (!rules.success) return err(rules.error);
    return ok(instance);
  }

  override formatted(): TUrlOriginFormatted {
    return this.getValue();
  }
  override toString(): string {
    return this.getValue();
  }
  override getDescription(): string {
    return (
      "URL origin (protocol + host + port)." +
      " HTTPS required," +
      " HTTP allowed only for localhost."
    );
  }
  override getShortDescription(): string {
    return "Origin";
  }
}
