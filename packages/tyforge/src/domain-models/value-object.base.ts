import { ClassDomainModels } from "./class-domain-models.base";

export abstract class ValueObject<TProps, TPropsJson> extends ClassDomainModels<
  TProps,
  TPropsJson
> {
  equals(input: ClassDomainModels<TProps, TPropsJson>): boolean {
    if (!input || input.constructor !== this.constructor) return false;
    // Every field takes part: redacted placeholders would compare as equal.
    return (
      JSON.stringify(this.serialize("redacted")) ===
      JSON.stringify(input.serialize("redacted"))
    );
  }
}
