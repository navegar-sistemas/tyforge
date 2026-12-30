import * as path from "node:path";
import type * as ts from "typescript";
import { Result, ok, err } from "@tyforge/result";
import { ExceptionValidation } from "@tyforge/exceptions/validation.exception";
import type { TCompiler } from "@tyforge/tools/compiler-loader.tool";
import { StaticEvaluator } from "./static-evaluator";
import type { TStaticObject, TStaticValue } from "./static-evaluator";
import type {
  IAbstractTypeFieldEntry,
  ITypeFieldCatalog,
  ITypeFieldEntry,
  ITypeFieldEnum,
  TTypeFieldSource,
} from "./type-field-catalog";

const BASE_CLASS = "TypeField";

export interface ITypeFieldReaderOptions {
  compiler: TCompiler;
  program: ts.Program;
  source: TTypeFieldSource;
  /** Folder that the paths in the messages are relative to. */
  cwd: string;
  /** Published classes have no source to read, only their catalog entry. */
  published?: ITypeFieldCatalog;
}

interface IConfig {
  config: TStaticObject;
  enum?: ITypeFieldEnum;
}

type TRead<T> = Result<T, ExceptionValidation>;

/** Turns the classes of `*.typefield.ts` files into catalog entries. */
export class TypeFieldReader {
  private readonly compiler: TCompiler;
  private readonly checker: ts.TypeChecker;
  private readonly evaluator: StaticEvaluator;

  constructor(private readonly options: ITypeFieldReaderOptions) {
    this.compiler = options.compiler;
    this.checker = options.program.getTypeChecker();
    this.evaluator = new StaticEvaluator(this.compiler, this.checker);
  }

  read(files: string[]): Result<ITypeFieldCatalog, ExceptionValidation[]> {
    const catalog: ITypeFieldCatalog = {
      typeFields: [],
      abstractTypeFields: [],
    };
    const errors: ExceptionValidation[] = [];
    for (const file of files) {
      const sourceFile = this.options.program.getSourceFile(file);
      if (!sourceFile) {
        errors.push(ExceptionValidation.create(file, "cannot be read"));
        continue;
      }
      this.readFile(sourceFile, catalog, errors);
    }
    return errors.length > 0 ? err(errors) : ok(catalog);
  }

  private readFile(
    sourceFile: ts.SourceFile,
    catalog: ITypeFieldCatalog,
    errors: ExceptionValidation[],
  ): void {
    let found = false;
    for (const declaration of this.exportedClasses(sourceFile)) {
      const chain = this.typeFieldChain(declaration);
      if (!chain.success) {
        errors.push(chain.error);
        found = true;
        continue;
      }
      if (chain.value === undefined) continue;
      found = true;

      const flags = this.compiler.getCombinedModifierFlags(declaration);
      if (flags & this.compiler.ModifierFlags.Abstract) {
        catalog.abstractTypeFields.push(
          this.readAbstract(declaration, chain.value),
        );
        continue;
      }
      const entry = this.readConcrete(declaration, chain.value);
      if (entry.success) catalog.typeFields.push(entry.value);
      else errors.push(...entry.error);
    }
    if (!found) {
      errors.push(
        this.fail(sourceFile, "has no exported class that extends TypeField"),
      );
    }
  }

  private exportedClasses(sourceFile: ts.SourceFile): ts.ClassDeclaration[] {
    const module = this.checker.getSymbolAtLocation(sourceFile);
    if (!module) return [];
    const classes: ts.ClassDeclaration[] = [];
    for (const symbol of this.checker.getExportsOfModule(module)) {
      const declaration = this.classOf(symbol);
      if (declaration?.getSourceFile() !== sourceFile) continue;
      if (!classes.includes(declaration)) classes.push(declaration);
    }
    return classes;
  }

  private classOf(
    symbol: ts.Symbol | undefined,
  ): ts.ClassDeclaration | undefined {
    return this.evaluator
      .resolveSymbol(symbol)
      ?.declarations?.find((d) => this.compiler.isClassDeclaration(d));
  }

  /**
   * Lists the class and its ancestors up to TypeField, which is left out.
   * Returns undefined when the class is not a TypeField.
   */
  private typeFieldChain(
    declaration: ts.ClassDeclaration,
  ): TRead<ts.ClassDeclaration[] | undefined> {
    const chain: ts.ClassDeclaration[] = [];
    let current = declaration;
    for (;;) {
      chain.push(current);
      const base = this.extendsClause(current);
      if (!base) return ok(undefined);
      const parent = this.classOf(
        this.checker.getSymbolAtLocation(base.expression),
      );
      if (!parent) {
        return err(
          this.fail(
            base,
            `the base class of ${this.nameOf(current)} was not found. ` +
              "Check the imports and the --tsconfig option",
          ),
        );
      }
      if (this.nameOf(parent) === BASE_CLASS) return ok(chain);
      if (chain.includes(parent)) return ok(undefined);
      current = parent;
    }
  }

  private extendsClause(
    declaration: ts.ClassDeclaration,
  ): ts.ExpressionWithTypeArguments | undefined {
    return declaration.heritageClauses
      ?.find(({ token }) => token === this.compiler.SyntaxKind.ExtendsKeyword)
      ?.types.at(0);
  }

  private readConcrete(
    declaration: ts.ClassDeclaration,
    chain: ts.ClassDeclaration[],
  ): Result<ITypeFieldEntry, ExceptionValidation[]> {
    const primitiveType = this.readPrimitiveType(declaration);
    const config = this.readConfig(chain);
    const description = this.readText(chain, "getDescription");
    const shortDescription = this.readText(chain, "getShortDescription");
    if (
      primitiveType.success &&
      config.success &&
      description.success &&
      shortDescription.success
    ) {
      return ok({
        name: this.nameOf(declaration),
        source: this.options.source,
        category: this.categoryOf(declaration),
        primitiveType: primitiveType.value,
        ...config.value,
        description: description.value,
        shortDescription: shortDescription.value,
      });
    }
    return err(
      [primitiveType, config, description, shortDescription].flatMap(
        (result) => (result.success ? [] : [result.error]),
      ),
    );
  }

  private readAbstract(
    declaration: ts.ClassDeclaration,
    chain: ts.ClassDeclaration[],
  ): IAbstractTypeFieldEntry {
    const primitiveType = this.readPrimitiveType(declaration);
    const config = this.readConfig(chain);
    const description = this.readText(chain, "getDescription");
    const shortDescription = this.readText(chain, "getShortDescription");
    return {
      name: this.nameOf(declaration),
      source: this.options.source,
      category: this.categoryOf(declaration),
      // A generic base only knows its primitive type in the subclasses.
      primitiveType: primitiveType.success ? primitiveType.value : "unknown",
      ...(config.success ? config.value : {}),
      ...(description.success ? { description: description.value } : {}),
      ...(shortDescription.success
        ? { shortDescription: shortDescription.value }
        : {}),
    };
  }

  private readPrimitiveType(declaration: ts.ClassDeclaration): TRead<string> {
    const { TypeFlags, TypeFormatFlags } = this.compiler;
    const getValue = this.checker
      .getTypeAtLocation(declaration)
      .getProperty("getValue");
    const signature =
      getValue &&
      this.checker.getTypeOfSymbol(getValue).getCallSignatures().at(0);
    if (signature) {
      const type = this.checker.getBaseTypeOfLiteralType(
        signature.getReturnType(),
      );
      if (!(type.flags & (TypeFlags.Any | TypeFlags.TypeParameter))) {
        return ok(
          this.checker.typeToString(
            type,
            undefined,
            // Shows the type itself instead of an alias such as `TJson`.
            TypeFormatFlags.InTypeAlias | TypeFormatFlags.NoTruncation,
          ),
        );
      }
    }
    return err(
      this.fail(
        declaration,
        `the primitive type of ${this.nameOf(declaration)} was not found`,
      ),
    );
  }

  private readConfig(chain: ts.ClassDeclaration[]): TRead<IConfig> {
    const owner = this.nameOf(chain[0]);
    for (const declaration of chain) {
      const published = this.publishedEntry(declaration);
      if (published?.config) {
        return ok({
          config: published.config,
          ...(published.enum ? { enum: published.enum } : {}),
        });
      }
      const expression = this.configExpression(declaration);
      if (expression === undefined) continue;
      if (expression.success)
        return this.evaluateConfig(owner, expression.value);
      return expression;
    }
    return err(this.fail(chain[0], `${owner}.config was not found`));
  }

  private configExpression(
    declaration: ts.ClassDeclaration,
  ): TRead<ts.Expression> | undefined {
    const ts = this.compiler;
    for (const member of declaration.members) {
      if (!this.isInstanceMember(member, "config")) continue;
      if (ts.isPropertyDeclaration(member) && member.initializer) {
        return ok(member.initializer);
      }
      if (ts.isGetAccessorDeclaration(member) && member.body) {
        const returned = this.returnedExpression(member.body);
        if (returned) return ok(returned);
        return err(
          this.fail(
            member,
            `${this.nameOf(declaration)}.config must return a fixed value`,
          ),
        );
      }
    }
    return undefined;
  }

  private evaluateConfig(
    owner: string,
    expression: ts.Expression,
  ): TRead<IConfig> {
    const evaluated = this.evaluator.evaluate(expression);
    if (!evaluated.success) {
      return err(
        this.fail(evaluated.error, `${owner}.config must have fixed values`),
      );
    }
    if (typeof evaluated.value !== "object") {
      return err(this.fail(expression, `${owner}.config must be an object`));
    }
    const { validateEnum, ...config } = evaluated.value;
    if (validateEnum === undefined) return ok({ config });

    const reference = this.evaluator.findProperty(expression, "validateEnum");
    const name = reference && this.enumName(reference);
    if (name === undefined || typeof validateEnum !== "object") {
      return err(
        this.fail(
          reference ?? expression,
          `${owner}.config.validateEnum must refer to a named constant`,
        ),
      );
    }
    return ok({ config, enum: { name, values: validateEnum } });
  }

  private enumName(reference: ts.Expression): string | undefined {
    if (!this.compiler.isIdentifier(reference)) return undefined;
    const symbol = this.checker.getSymbolAtLocation(reference);
    return this.evaluator.resolveSymbol(symbol)?.name;
  }

  private readText(
    chain: ts.ClassDeclaration[],
    method: "getDescription" | "getShortDescription",
  ): TRead<string> {
    const label = `${this.nameOf(chain[0])}.${method}()`;
    for (const declaration of chain) {
      const published = this.publishedEntry(declaration);
      const publishedText =
        method === "getDescription"
          ? published?.description
          : published?.shortDescription;
      if (publishedText !== undefined) return ok(publishedText);

      for (const member of declaration.members) {
        if (!this.isInstanceMember(member, method)) continue;
        if (!this.compiler.isMethodDeclaration(member) || !member.body)
          continue;
        const returned = this.returnedExpression(member.body);
        const value = returned && this.evaluator.evaluate(returned);
        if (value?.success && this.isText(value.value)) return ok(value.value);
        const node = value && !value.success ? value.error : member;
        return err(this.fail(node, `${label} must return a fixed value`));
      }
    }
    return err(this.fail(chain[0], `${label} was not found`));
  }

  private isText(value: TStaticValue): value is string {
    return typeof value === "string";
  }

  private isInstanceMember(member: ts.ClassElement, name: string): boolean {
    const ts = this.compiler;
    const isStatic =
      ts.getCombinedModifierFlags(member) & ts.ModifierFlags.Static;
    return (
      !isStatic &&
      member.name !== undefined &&
      ts.isIdentifier(member.name) &&
      member.name.text === name
    );
  }

  private returnedExpression(body: ts.Block): ts.Expression | undefined {
    const [statement, ...others] = body.statements;
    if (others.length > 0 || !statement) return undefined;
    return this.compiler.isReturnStatement(statement)
      ? statement.expression
      : undefined;
  }

  private publishedEntry(
    declaration: ts.ClassDeclaration,
  ): IAbstractTypeFieldEntry | undefined {
    const { published } = this.options;
    if (!published || !declaration.getSourceFile().isDeclarationFile) {
      return undefined;
    }
    const name = this.nameOf(declaration);
    return [...published.typeFields, ...published.abstractTypeFields].find(
      (entry) => entry.name === name,
    );
  }

  private nameOf(declaration: ts.ClassDeclaration): string {
    return declaration.name?.text ?? "default";
  }

  private categoryOf(declaration: ts.ClassDeclaration): string {
    const file = path.resolve(declaration.getSourceFile().fileName);
    return path.basename(path.dirname(file));
  }

  private fail(node: ts.Node, detail: string): ExceptionValidation {
    const sourceFile = node.getSourceFile();
    const start = node.getStart(sourceFile);
    const { line } = sourceFile.getLineAndCharacterOfPosition(start);
    const file = path.relative(this.options.cwd, sourceFile.fileName);
    const location = `${file.split(path.sep).join("/")}:${line + 1}`;
    return ExceptionValidation.create(location, detail);
  }
}
