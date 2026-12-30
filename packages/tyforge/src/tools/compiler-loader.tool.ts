import { Result, ok, err } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import { TypeGuard } from "@tyforge/tools/type_guard";

export type TCompiler = typeof import("typescript");
export type TImportModule = (name: string) => Promise<unknown>;

// TypeScript 7 no longer ships the compiler API in its main module. Microsoft
// publishes the version 6 API as a separate package, to be used side by side.
const COMPILER_PACKAGES = ["typescript", "@typescript/typescript6"];

const importModule: TImportModule = (name) => import(name);

export class ToolCompilerLoader {
  constructor(private readonly importer: TImportModule = importModule) {}

  async load(): Promise<Result<TCompiler, ExceptionValidation>> {
    for (const name of COMPILER_PACKAGES) {
      const compiler = await this.importCompiler(name);
      if (!compiler.success) return compiler;
      if (compiler.value !== undefined) return ok(compiler.value);
    }
    return err(
      ExceptionValidation.create(
        "typescript",
        "the TypeScript compiler API was not found. Run " +
          "`npm install -D typescript@6`, or " +
          "`npm install -D @typescript/typescript6` " +
          "if the project uses TypeScript 7 or later",
      ),
    );
  }

  private async importCompiler(
    name: string,
  ): Promise<Result<TCompiler | undefined, ExceptionValidation>> {
    let loaded: unknown;
    try {
      loaded = await this.importer(name);
    } catch (error) {
      if (ToolCompilerLoader.isMissing(error, name)) return ok(undefined);
      return err(ExceptionValidation.create(name, String(error)));
    }
    if (ToolCompilerLoader.isCompiler(loaded)) return ok(loaded);
    if (!TypeGuard.isRecord(loaded)) return ok(undefined);
    return ok(
      ToolCompilerLoader.isCompiler(loaded.default)
        ? loaded.default
        : undefined,
    );
  }

  private static isMissing(error: unknown, name: string): boolean {
    return (
      error instanceof Error &&
      "code" in error &&
      error.code === "ERR_MODULE_NOT_FOUND" &&
      error.message.includes(`'${name}'`)
    );
  }

  private static isCompiler(value: unknown): value is TCompiler {
    return (
      TypeGuard.isRecord(value) && TypeGuard.isCallable(value.createProgram)
    );
  }
}
