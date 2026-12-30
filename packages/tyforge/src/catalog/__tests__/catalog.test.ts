import { after, before, describe, it } from "node:test";
import { strict as assert } from "node:assert";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import * as ts from "typescript";
import * as typeFieldExports from "@tyforge/type-fields";
import { TypeField } from "@tyforge/type-fields";
import { CatalogCommand } from "../catalog-command";
import { TypeFieldCatalog } from "../type-field-catalog";
import type { ITypeFieldCatalog } from "../type-field-catalog";

const packageRoot = fileURLToPath(new URL("../../../", import.meta.url));
let workspace = "";
let publishedCatalogPath = "";

function readCatalog(file: string): ITypeFieldCatalog {
  const catalog = TypeFieldCatalog.read(file);
  if (!catalog.success) throw catalog.error;
  return catalog.value;
}

function run(cwd: string, args: string[] = []) {
  return new CatalogCommand({
    compiler: ts,
    cwd,
    publishedCatalogPath,
  }).execute(args);
}

// Same shape as the published declarations: no initializers and no bodies.
const DECLARATIONS = `
export declare abstract class TypeField<TPrimitive, TFormatted = TPrimitive> {
  abstract readonly config: object;
  protected constructor(value: TPrimitive, fieldPath: string);
  getValue(): TPrimitive;
  abstract getDescription(): string;
  abstract getShortDescription(): string;
}
export declare abstract class FIdentifier extends TypeField<string> {
  abstract getDescription(): string;
  abstract getShortDescription(): string;
}
export declare class FMoney extends TypeField<number> {
  readonly config: object;
  getDescription(): string;
  getShortDescription(): string;
}
export declare const OAppStatus: {
  readonly ACTIVE: "active";
  readonly INACTIVE: "inactive";
};
`;

function createProject(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(workspace, "project-"));
  const all = {
    "package.json": '{ "name": "shop" }',
    "tsconfig.json":
      '{ "compilerOptions": { "strict": true, "module": "esnext", ' +
      '"moduleResolution": "bundler", "paths": { "@/*": ["./src/*"] } } }',
    "node_modules/tyforge/package.json":
      '{ "name": "tyforge", "types": "index.d.ts" }',
    "node_modules/tyforge/index.d.ts": DECLARATIONS,
    ...files,
  };
  for (const [name, content] of Object.entries(all)) {
    const file = path.join(root, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  return root;
}

function typeField(options: {
  name?: string;
  base?: string;
  config?: string;
  description?: string;
  before?: string;
}): string {
  const {
    name = "FSku",
    base = "TypeField<string>",
    config = 'readonly config = { jsonSchemaType: "string", ' +
      "minLength: 3, maxLength: 5 };",
    description = 'return "Product code.";',
    before: header = 'import { TypeField } from "tyforge";',
  } = options;
  return `${header}
export class ${name} extends ${base} {
  ${config}
  getDescription(): string { ${description} }
  getShortDescription(): string { return "SKU"; }
}
`;
}

function readOwn(files: Record<string, string>): ITypeFieldCatalog {
  const root = createProject(files);
  const result = run(root, ["--own-only"]);
  if (!result.success) {
    throw new Error(result.error.map((e) => `${e.field}: ${e.detail}`).join());
  }
  return readCatalog(path.join(root, "type-fields.catalog.json"));
}

function readErrors(
  files: Record<string, string>,
  args: string[] = [],
): string[] {
  const root = createProject(files);
  const result = run(root, args);
  assert.equal(result.success, false);
  assert.equal(
    fs.existsSync(path.join(root, "type-fields.catalog.json")),
    false,
  );
  if (result.success) return [];
  return result.error.map(({ field, detail }) =>
    `${field}: ${detail}`.replaceAll(root, "<root>"),
  );
}

describe("tyforge-catalog", () => {
  before(() => {
    workspace = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), "tyforge-catalog-")),
    );
    publishedCatalogPath = path.join(workspace, "tyforge.catalog.json");
    const result = run(packageRoot, ["--out", publishedCatalogPath]);
    if (!result.success) throw result.error[0];
  });
  after(() => fs.rmSync(workspace, { recursive: true, force: true }));

  describe("TypeFields do TyForge", () => {
    it("tem exatamente as classes exportadas", () => {
      const exported = Object.keys(typeFieldExports)
        .filter((name) => /^F[A-Z]/.test(name))
        .sort();
      const catalog = readCatalog(publishedCatalogPath);
      const names = [...catalog.typeFields, ...catalog.abstractTypeFields]
        .map(({ name }) => name)
        .sort();
      assert.deepEqual(names, exported);
      assert.deepEqual(
        catalog.abstractTypeFields.map(({ name }) => name),
        ["FCodeName", "FIdentifier", "FDate"],
      );
    });

    it("tem os mesmos valores que as classes têm em execução", () => {
      const classes = new Map<string, unknown>(
        Object.entries(typeFieldExports),
      );
      for (const entry of readCatalog(publishedCatalogPath).typeFields) {
        const constructor = classes.get(entry.name);
        assert.ok(typeof constructor === "function", entry.name);
        const instance: unknown = Reflect.construct(constructor, ["", "field"]);
        assert.ok(instance instanceof TypeField, entry.name);

        const { validateEnum, ...config } = Object.fromEntries(
          Object.entries(instance.config),
        );
        assert.deepEqual(entry.config, config, entry.name);
        assert.deepEqual(entry.enum?.values, validateEnum, entry.name);
        assert.equal(entry.description, instance.getDescription());
        assert.equal(entry.shortDescription, instance.getShortDescription());
        assert.equal(entry.source, "tyforge");
      }
    });

    it("lê categoria, tipo primitivo, enum e limites herdados", () => {
      const { typeFields } = readCatalog(publishedCatalogPath);
      const find = (name: string) => typeFields.find((f) => f.name === name);
      assert.equal(find("FEmail")?.category, "identity");
      assert.equal(find("FDateISODate")?.primitiveType, "Date");
      assert.equal(find("FJson")?.primitiveType, "{ [x: string]: unknown; }");
      assert.equal(find("FBoolean")?.primitiveType, "boolean");
      assert.equal(find("FBoolInt")?.primitiveType, "number");
      assert.deepEqual(find("FSortOrder")?.enum, {
        name: "OSortOrder",
        values: { ASC: "asc", DESC: "desc" },
      });
      assert.deepEqual(find("FCurrency")?.config, find("FMoney")?.config);
    });
  });

  describe("TypeFields do projeto", () => {
    it("junta os do TyForge com os do projeto, sempre na mesma ordem", () => {
      const root = createProject({
        "src/order/type-fields/sku.typefield.ts": typeField({}),
      });
      const result = run(root);
      if (!result.success) throw result.error[0];
      const file = path.join(root, "type-fields.catalog.json");
      const catalog = readCatalog(file);
      const tyforge = readCatalog(publishedCatalogPath).typeFields;

      assert.deepEqual(catalog.typeFields.slice(0, -1), tyforge);
      assert.deepEqual(catalog.typeFields.at(-1), {
        name: "FSku",
        source: "project",
        category: "type-fields",
        primitiveType: "string",
        config: { jsonSchemaType: "string", minLength: 3, maxLength: 5 },
        description: "Product code.",
        shortDescription: "SKU",
      });
      assert.equal(
        result.value,
        `${tyforge.length} TypeFields from tyforge and 1 from the project ` +
          "written to type-fields.catalog.json",
      );

      const first = fs.readFileSync(file, "utf-8");
      assert.equal(run(root).success, true);
      assert.equal(fs.readFileSync(file, "utf-8"), first);
    });

    it("lê constantes importadas, contas, textos somados e getters", () => {
      const catalog = readOwn({
        "src/limits.ts":
          "export const KB = 1024;\n" +
          "export const LIMITS = { MIN: -(1 + 1), MAX: 4 * KB } as const;",
        "src/code/size.typefield.ts": typeField({
          name: "FSize",
          base: "TypeField<number>",
          before:
            'import { TypeField } from "tyforge";\n' +
            'import { LIMITS as RANGE } from "@/limits";\n' +
            'const BASE = { jsonSchemaType: "number", min: 0 } as const;',
          config:
            "static readonly PRECISION = 2;\n" +
            "get config() { return { ...BASE, min: RANGE.MIN, " +
            "max: RANGE.MAX, decimalPrecision: FSize.PRECISION }; }",
          description: 'return "Size, " + `up to ${RANGE.MAX} bytes.`;',
        }),
      });
      const [size] = catalog.typeFields;
      assert.deepEqual(size.config, {
        jsonSchemaType: "number",
        min: -2,
        max: 4096,
        decimalPrecision: 2,
      });
      assert.equal(size.description, "Size, up to 4096 bytes.");
      assert.equal(size.primitiveType, "number");
      assert.equal(catalog.typeFields.length, 1);
    });

    it("lê enums do projeto, do TyForge e do TypeScript", () => {
      const field = (name: string, header: string, reference: string) =>
        typeField({
          name,
          before: `import { TypeField } from "tyforge";\n${header}`,
          config:
            'readonly config = { jsonSchemaType: "string", minLength: 1, ' +
            `maxLength: 9, validateEnum: ${reference} };`,
        });
      const { typeFields } = readOwn({
        "src/a.typefield.ts": field(
          "FOwn",
          'export const OOwn = { PAID: "paid", "IN-REVIEW": "review" } as const;',
          "OOwn",
        ),
        "src/b.typefield.ts": field(
          "FPublished",
          'import { OAppStatus as Status } from "tyforge";',
          "Status",
        ),
        "src/c.typefield.ts": field(
          "FNative",
          'export enum EColor { RED = "red" }',
          "EColor",
        ),
      });
      assert.deepEqual(
        Object.fromEntries(typeFields.map((f) => [f.name, f.enum])),
        {
          FOwn: {
            name: "OOwn",
            values: { PAID: "paid", "IN-REVIEW": "review" },
          },
          FPublished: {
            name: "OAppStatus",
            values: { ACTIVE: "active", INACTIVE: "inactive" },
          },
          FNative: { name: "EColor", values: { RED: "red" } },
        },
      );
      for (const { config } of typeFields) {
        assert.equal("validateEnum" in config, false);
      }
    });

    it("herda de classes do TyForge e do projeto", () => {
      const { typeFields, abstractTypeFields } = readOwn({
        "src/price.typefield.ts":
          'import { FMoney } from "tyforge";\n' +
          "export class FPrice extends FMoney {}",
        "src/base-code.typefield.ts":
          'import { TypeField } from "tyforge";\n' +
          "export abstract class FBaseCode extends TypeField<string> {\n" +
          '  readonly config = { jsonSchemaType: "string", ' +
          "minLength: 1, maxLength: 2 };\n" +
          "}",
        "src/code.typefield.ts": typeField({
          name: "FCode",
          base: "FBaseCode",
          before: 'import { FBaseCode } from "./base-code.typefield";',
          config: "",
        }),
      });
      const published = readCatalog(publishedCatalogPath).typeFields;
      const money = published.find(({ name }) => name === "FMoney");
      const [code, price] = typeFields;
      assert.deepEqual(price.config, money?.config);
      assert.equal(price.description, money?.description);
      assert.equal(code.config.maxLength, 2);
      assert.deepEqual(abstractTypeFields, [
        {
          name: "FBaseCode",
          source: "project",
          category: "src",
          primitiveType: "string",
          config: { jsonSchemaType: "string", minLength: 1, maxLength: 2 },
        },
      ]);
    });

    it("aceita --root, --out e --tsconfig", () => {
      const root = createProject({
        "app/sku.typefield.ts": typeField({}),
        "config/tsconfig.app.json":
          '{ "extends": "../tsconfig.json", "include": ["nothing"] }',
      });
      const result = run(root, [
        "--root",
        "app",
        "--out",
        "build/meta/fields.json",
        "--tsconfig",
        "config/tsconfig.app.json",
        "--own-only",
      ]);
      if (!result.success) throw result.error[0];
      assert.equal(
        result.value,
        "1 TypeFields from the project written to build/meta/fields.json",
      );
      const catalog = readCatalog(path.join(root, "build/meta/fields.json"));
      assert.equal(catalog.typeFields[0].category, "app");
    });

    it("um projeto sem TypeFields próprios fica só com os do TyForge", () => {
      const root = createProject({ "src/index.ts": "export {};" });
      assert.equal(run(root).success, true);
      assert.deepEqual(
        readCatalog(path.join(root, "type-fields.catalog.json")),
        readCatalog(publishedCatalogPath),
      );
    });
  });

  describe("erros", () => {
    const readError = (source: string): string[] =>
      readErrors({ "src/sku.typefield.ts": source });

    it("aponta arquivo e linha de cada valor que não é fixo", () => {
      const errors = readErrors({
        "src/a.typefield.ts": typeField({
          name: "FA",
          description: "return `Code ${this.getValue()}`;",
        }),
        "src/b.typefield.ts": typeField({
          name: "FB",
          config:
            'readonly config = { jsonSchemaType: "string", minLength: 1,\n' +
            "    maxLength: Number(process.env.MAX) };",
          description: 'if (Date.now()) return "a"; return "b";',
        }),
      });
      assert.deepEqual(errors, [
        "src/a.typefield.ts:4: FA.getDescription() must return a fixed value",
        "src/b.typefield.ts:4: FB.config must have fixed values",
        "src/b.typefield.ts:5: FB.getDescription() must return a fixed value",
      ]);
    });

    it("recusa variáveis que podem mudar e valores não finitos", () => {
      const header = 'import { TypeField } from "tyforge";\n';
      const config = (max: string) =>
        'readonly config = { jsonSchemaType: "string", ' +
        `minLength: 1, maxLength: ${max} };`;
      for (const [before, max] of [
        [`${header}let max = 5;`, "max"],
        [`${header}class Limits { static max = 5; }`, "Limits.max"],
        [header, "Number.POSITIVE_INFINITY"],
        [header, "1 / 0"],
        [`${header}const max: number = max;`, "max"],
      ]) {
        const [error] = readError(typeField({ before, config: config(max) }));
        assert.match(error, /FSku\.config must have fixed values$/, max);
      }
    });

    it("exige um enum com nome", () => {
      const [error] = readError(
        typeField({
          config:
            'readonly config = { jsonSchemaType: "string", minLength: 1, ' +
            'maxLength: 9, validateEnum: { A: "a" } };',
        }),
      );
      assert.equal(
        error,
        "src/sku.typefield.ts:3: FSku.config.validateEnum must refer to a named constant",
      );
    });

    it("avisa quando falta config ou descrição", () => {
      assert.deepEqual(
        readError(
          'import { FIdentifier } from "tyforge";\n' +
            "export class FSku extends FIdentifier {}",
        ),
        [
          "src/sku.typefield.ts:2: FSku.config was not found",
          "src/sku.typefield.ts:2: FSku.getDescription() was not found",
          "src/sku.typefield.ts:2: FSku.getShortDescription() was not found",
        ],
      );
    });

    it("avisa quando a classe base não é encontrada", () => {
      const [error] = readError(
        typeField({ before: 'import { TypeField } from "missing";' }),
      );
      assert.match(error, /^src\/sku\.typefield\.ts:2: the base class of FSku/);
    });

    it("avisa quando o arquivo não tem um TypeField exportado", () => {
      const expected =
        "src/sku.typefield.ts:1: has no exported class that extends TypeField";
      assert.deepEqual(readError("export class FSku {}"), [expected]);
      assert.deepEqual(readError("export const a = 1;"), [expected]);
      assert.deepEqual(readError("const a = 1;"), [expected]);
    });

    it("recusa opções, pasta e tsconfig inválidos", () => {
      const files = { "src/sku.typefield.ts": typeField({}) };
      const cases: [string[], RegExp][] = [
        [["--rot", "app"], /^--rot: is not an option\. usage: /],
        [["app"], /^app: is not an option/],
        [["--out"], /^--out: needs a value/],
        [["--root", "--own-only"], /^--root: needs a value/],
        [["--root", "missing"], /^<root>\/missing: is not a folder/],
        [["--tsconfig", "missing.json"], /^<root>\/missing\.json: /],
      ];
      for (const [args, message] of cases) {
        assert.match(readErrors(files, args)[0], message);
      }
      assert.match(
        readErrors({ ...files, "tsconfig.json": "{ invalid" })[0],
        /^<root>\/tsconfig\.json: /,
      );
      assert.match(
        readErrors({ ...files, "package.json": "{ invalid" })[0],
        /^<root>\/package\.json: SyntaxError/,
      );
    });

    it("avisa quando o catálogo do TyForge não pode ser lido", () => {
      const root = createProject({});
      const invalid = path.join(root, "invalid.json");
      fs.writeFileSync(invalid, '{ "typeFields": [{}] }');
      const missing = path.join(root, "missing.json");
      for (const [file, message] of [
        [invalid, "is not a TypeField catalog"],
        [missing, "cannot read the TyForge catalog"],
      ]) {
        const result = TypeFieldCatalog.read(file);
        assert.equal(result.success, false);
        if (!result.success) assert.ok(result.error.detail.includes(message));
      }
    });
  });
});
