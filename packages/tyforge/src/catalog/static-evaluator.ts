import type * as ts from "typescript";
import { Result, ok, err } from "@tyforge/result";
import type { TCompiler } from "@tyforge/tools/compiler-loader.tool";

export type TStaticValue = string | number | boolean | TStaticObject;
export type TStaticObject = { readonly [key: string]: TStaticValue };

/** The error is the node whose value is only known when the code runs. */
export type TStaticResult<T = TStaticValue> = Result<T, ts.Node>;

const NUMBER_CONSTANTS: ReadonlyMap<string, number> = new Map([
  ["EPSILON", Number.EPSILON],
  ["MAX_SAFE_INTEGER", Number.MAX_SAFE_INTEGER],
  ["MAX_VALUE", Number.MAX_VALUE],
  ["MIN_SAFE_INTEGER", Number.MIN_SAFE_INTEGER],
  ["MIN_VALUE", Number.MIN_VALUE],
]);

/** Computes the value of an expression from the source, without running it. */
export class StaticEvaluator {
  private readonly visiting = new Set<ts.Node>();

  constructor(
    private readonly compiler: TCompiler,
    private readonly checker: ts.TypeChecker,
  ) {}

  evaluate(expression: ts.Expression): TStaticResult {
    const ts = this.compiler;
    const node = this.unwrap(expression);

    if (ts.isStringLiteralLike(node)) return ok(node.text);
    if (ts.isNumericLiteral(node)) return ok(Number(node.text));
    if (node.kind === ts.SyntaxKind.TrueKeyword) return ok(true);
    if (node.kind === ts.SyntaxKind.FalseKeyword) return ok(false);
    if (ts.isPrefixUnaryExpression(node)) return this.evaluateSign(node);
    if (ts.isBinaryExpression(node)) return this.evaluateBinary(node);
    if (ts.isTemplateExpression(node)) return this.evaluateTemplate(node);
    if (ts.isObjectLiteralExpression(node)) return this.evaluateObject(node);
    if (ts.isIdentifier(node)) {
      return this.evaluateSymbol(this.checker.getSymbolAtLocation(node), node);
    }
    if (ts.isPropertyAccessExpression(node)) {
      return this.evaluatePropertyAccess(node);
    }
    return err(node);
  }

  /** Finds the expression assigned to a key of an object, through constants. */
  findProperty(
    expression: ts.Expression,
    name: string,
  ): ts.Expression | undefined {
    const ts = this.compiler;
    const node = this.unwrap(expression);
    if (!ts.isObjectLiteralExpression(node)) {
      const initializer = this.findInitializer(node);
      return initializer && this.findProperty(initializer, name);
    }
    for (const property of [...node.properties].reverse()) {
      if (ts.isSpreadAssignment(property)) {
        const found = this.findProperty(property.expression, name);
        if (found) return found;
      } else if (property.name && this.keyOf(property.name) === name) {
        if (ts.isPropertyAssignment(property)) return property.initializer;
        if (ts.isShorthandPropertyAssignment(property)) return property.name;
      }
    }
    return undefined;
  }

  resolveSymbol(symbol: ts.Symbol | undefined): ts.Symbol | undefined {
    if (symbol === undefined) return undefined;
    return symbol.flags & this.compiler.SymbolFlags.Alias
      ? this.checker.getAliasedSymbol(symbol)
      : symbol;
  }

  private unwrap(expression: ts.Expression): ts.Expression {
    const ts = this.compiler;
    let node = expression;
    while (
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isSatisfiesExpression(node)
    ) {
      node = node.expression;
    }
    return node;
  }

  private findInitializer(node: ts.Expression): ts.Expression | undefined {
    const ts = this.compiler;
    const name = ts.isPropertyAccessExpression(node) ? node.name : node;
    const declaration = this.resolveSymbol(
      this.checker.getSymbolAtLocation(name),
    )?.valueDeclaration;
    if (
      declaration &&
      (ts.isVariableDeclaration(declaration) ||
        ts.isPropertyDeclaration(declaration) ||
        ts.isPropertyAssignment(declaration))
    ) {
      return declaration.initializer;
    }
    return undefined;
  }

  private evaluateSign(node: ts.PrefixUnaryExpression): TStaticResult {
    const operand = this.evaluate(node.operand);
    if (!operand.success) return operand;
    if (typeof operand.value !== "number") return err(node);
    if (node.operator === this.compiler.SyntaxKind.MinusToken) {
      return ok(-operand.value);
    }
    if (node.operator === this.compiler.SyntaxKind.PlusToken) return operand;
    return err(node);
  }

  private evaluateBinary(node: ts.BinaryExpression): TStaticResult {
    const { SyntaxKind } = this.compiler;
    const leftResult = this.evaluate(node.left);
    if (!leftResult.success) return leftResult;
    const rightResult = this.evaluate(node.right);
    if (!rightResult.success) return rightResult;
    const left = leftResult.value;
    const right = rightResult.value;

    if (typeof left === "number" && typeof right === "number") {
      switch (node.operatorToken.kind) {
        case SyntaxKind.PlusToken:
          return this.finite(left + right, node);
        case SyntaxKind.MinusToken:
          return this.finite(left - right, node);
        case SyntaxKind.AsteriskToken:
          return this.finite(left * right, node);
        case SyntaxKind.SlashToken:
          return this.finite(left / right, node);
        case SyntaxKind.AsteriskAsteriskToken:
          return this.finite(left ** right, node);
        default:
          return err(node);
      }
    }
    const isText = typeof left === "string" || typeof right === "string";
    const isObject = typeof left === "object" || typeof right === "object";
    if (
      node.operatorToken.kind === SyntaxKind.PlusToken &&
      isText &&
      !isObject
    ) {
      return ok(`${left}${right}`);
    }
    return err(node);
  }

  private finite(value: number, node: ts.Node): TStaticResult {
    return Number.isFinite(value) ? ok(value) : err(node);
  }

  private evaluateTemplate(node: ts.TemplateExpression): TStaticResult {
    let text = node.head.text;
    for (const span of node.templateSpans) {
      const value = this.evaluate(span.expression);
      if (!value.success) return value;
      if (typeof value.value === "object") return err(span.expression);
      text += `${value.value}${span.literal.text}`;
    }
    return ok(text);
  }

  private evaluateObject(node: ts.ObjectLiteralExpression): TStaticResult {
    const ts = this.compiler;
    const entries = new Map<string, TStaticValue>();
    for (const property of node.properties) {
      if (ts.isSpreadAssignment(property)) {
        const spread = this.evaluate(property.expression);
        if (!spread.success) return spread;
        if (typeof spread.value !== "object") return err(property);
        for (const [key, value] of Object.entries(spread.value)) {
          entries.set(key, value);
        }
        continue;
      }
      const key = property.name && this.keyOf(property.name);
      if (key === undefined) return err(property);
      const value = this.evaluateMember(property);
      if (!value.success) return value;
      entries.set(key, value.value);
    }
    return ok(Object.fromEntries(entries));
  }

  private evaluateMember(property: ts.ObjectLiteralElementLike): TStaticResult {
    const ts = this.compiler;
    if (ts.isPropertyAssignment(property)) {
      return this.evaluate(property.initializer);
    }
    if (ts.isShorthandPropertyAssignment(property)) {
      return this.evaluateSymbol(
        this.checker.getShorthandAssignmentValueSymbol(property),
        property,
      );
    }
    return err(property);
  }

  private keyOf(name: ts.PropertyName): string | undefined {
    const ts = this.compiler;
    if (
      ts.isIdentifier(name) ||
      ts.isStringLiteral(name) ||
      ts.isNumericLiteral(name)
    ) {
      return name.text;
    }
    return undefined;
  }

  private evaluatePropertyAccess(
    node: ts.PropertyAccessExpression,
  ): TStaticResult {
    const ts = this.compiler;
    if (ts.isIdentifier(node.expression) && node.expression.text === "Number") {
      const constant = NUMBER_CONSTANTS.get(node.name.text);
      return constant === undefined ? err(node) : ok(constant);
    }
    return this.evaluateSymbol(
      this.checker.getSymbolAtLocation(node.name),
      node,
    );
  }

  private evaluateSymbol(
    symbol: ts.Symbol | undefined,
    node: ts.Node,
  ): TStaticResult {
    const resolved = this.resolveSymbol(symbol);
    const declaration = resolved?.valueDeclaration;
    // A constant that refers to itself never gets a value.
    if (!resolved || !declaration || this.visiting.has(declaration)) {
      return err(node);
    }
    this.visiting.add(declaration);
    const result = this.evaluateDeclaration(resolved, declaration, node);
    this.visiting.delete(declaration);
    return result;
  }

  private evaluateDeclaration(
    symbol: ts.Symbol,
    declaration: ts.Declaration,
    node: ts.Node,
  ): TStaticResult {
    const ts = this.compiler;
    if (ts.isEnumMember(declaration)) {
      const value = this.checker.getConstantValue(declaration);
      return value === undefined ? err(node) : ok(value);
    }
    if (ts.isEnumDeclaration(declaration)) {
      return this.evaluateEnum(declaration);
    }
    if (ts.isPropertyAssignment(declaration)) {
      return this.evaluate(declaration.initializer);
    }
    if (this.isConstant(declaration)) {
      if (declaration.initializer) {
        return this.evaluate(declaration.initializer);
      }
    } else if (!ts.isPropertySignature(declaration)) {
      return err(node);
    }
    // Declaration files keep the value of a constant only in its type.
    return this.evaluateType(this.checker.getTypeOfSymbol(symbol), node);
  }

  private evaluateEnum(declaration: ts.EnumDeclaration): TStaticResult {
    const entries = new Map<string, TStaticValue>();
    for (const member of declaration.members) {
      const key = this.keyOf(member.name);
      const value = this.checker.getConstantValue(member);
      if (key === undefined || value === undefined) return err(member);
      entries.set(key, value);
    }
    return ok(Object.fromEntries(entries));
  }

  private isConstant(
    declaration: ts.Declaration,
  ): declaration is ts.VariableDeclaration | ts.PropertyDeclaration {
    const ts = this.compiler;
    if (ts.isVariableDeclaration(declaration)) {
      return (ts.getCombinedNodeFlags(declaration) & ts.NodeFlags.Const) !== 0;
    }
    if (ts.isPropertyDeclaration(declaration)) {
      const flags = ts.getCombinedModifierFlags(declaration);
      const required = ts.ModifierFlags.Static | ts.ModifierFlags.Readonly;
      return (flags & required) === required;
    }
    return false;
  }

  private evaluateType(type: ts.Type, node: ts.Node): TStaticResult {
    const { TypeFlags } = this.compiler;
    if (type.isStringLiteral() || type.isNumberLiteral()) return ok(type.value);
    if (type.flags & TypeFlags.BooleanLiteral) {
      return ok(this.checker.typeToString(type) === "true");
    }
    const properties = type.getProperties();
    if (!(type.flags & TypeFlags.Object) || properties.length === 0) {
      return err(node);
    }
    const entries = new Map<string, TStaticValue>();
    for (const property of properties) {
      const value = this.evaluateType(
        this.checker.getTypeOfSymbol(property),
        node,
      );
      if (!value.success) return value;
      entries.set(property.name, value.value);
    }
    return ok(Object.fromEntries(entries));
  }
}
