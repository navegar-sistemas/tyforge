import * as fs from "node:fs";
import { Result, ok, err } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { TypeGuard } from "@tyforge/tools/type_guard";
import type { TStaticObject } from "./static-evaluator";

export const OTypeFieldSource = {
  TYFORGE: "tyforge",
  PROJECT: "project",
} as const;
export type TKeyTypeFieldSource = keyof typeof OTypeFieldSource;
export type TTypeFieldSource = (typeof OTypeFieldSource)[TKeyTypeFieldSource];

export interface ITypeFieldEnum {
  name: string;
  values: TStaticObject;
}

/** Abstract class made to be extended. Optional values are left to subclasses. */
export interface IAbstractTypeFieldEntry {
  name: string;
  source: TTypeFieldSource;
  category: string;
  primitiveType: string;
  config?: TStaticObject;
  enum?: ITypeFieldEnum;
  description?: string;
  shortDescription?: string;
}

export interface ITypeFieldEntry extends IAbstractTypeFieldEntry {
  config: TStaticObject;
  description: string;
  shortDescription: string;
}

export interface ITypeFieldCatalog {
  typeFields: ITypeFieldEntry[];
  abstractTypeFields: IAbstractTypeFieldEntry[];
}

export class TypeFieldCatalog {
  /** Reads the catalog that the TyForge build publishes with the package. */
  static read(
    filePath: string,
  ): Result<ITypeFieldCatalog, ExceptionValidation> {
    let parsed: unknown;
    try {
      parsed = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    } catch (error) {
      return err(
        ExceptionValidation.create(
          filePath,
          `cannot read the TyForge catalog (${String(error)})`,
        ),
      );
    }
    if (!TypeFieldCatalog.isCatalog(parsed)) {
      return err(
        ExceptionValidation.create(filePath, "is not a TypeField catalog"),
      );
    }
    return ok(parsed);
  }

  /** The order never depends on the file system, so the output is stable. */
  static merge(catalogs: ITypeFieldCatalog[]): ITypeFieldCatalog {
    return {
      typeFields: TypeFieldCatalog.sort(catalogs.flatMap((c) => c.typeFields)),
      abstractTypeFields: TypeFieldCatalog.sort(
        catalogs.flatMap((c) => c.abstractTypeFields),
      ),
    };
  }

  private static sort<T extends IAbstractTypeFieldEntry>(entries: T[]): T[] {
    const rank = (entry: T): string =>
      [
        entry.source === OTypeFieldSource.TYFORGE ? "0" : "1",
        entry.category,
        entry.name,
      ].join("\0");
    return [...entries].sort((a, b) => {
      const [left, right] = [rank(a), rank(b)];
      if (left === right) return 0;
      return left < right ? -1 : 1;
    });
  }

  private static isCatalog(value: unknown): value is ITypeFieldCatalog {
    if (!TypeGuard.isRecord(value)) return false;
    const { typeFields, abstractTypeFields } = value;
    return (
      Array.isArray(typeFields) &&
      Array.isArray(abstractTypeFields) &&
      typeFields.every(
        (entry) =>
          TypeFieldCatalog.isEntry(entry) &&
          entry.config !== undefined &&
          entry.description !== undefined &&
          entry.shortDescription !== undefined,
      ) &&
      abstractTypeFields.every((entry) => TypeFieldCatalog.isEntry(entry))
    );
  }

  private static isEntry(value: unknown): value is IAbstractTypeFieldEntry {
    if (!TypeGuard.isRecord(value)) return false;
    return [
      value.name,
      value.source,
      value.category,
      value.primitiveType,
    ].every((text) => TypeGuard.isString(text, "entry", 1).success);
  }
}
