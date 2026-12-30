import { describe, it } from "node:test";
import { strict as assert } from "node:assert";
import * as ts from "typescript";
import { ToolCompilerLoader } from "@tyforge/tools/compiler-loader.tool";

describe("ToolCompilerLoader", () => {
  const missing = (name: string) =>
    Object.assign(new Error(`Cannot find package '${name}' imported from x`), {
      code: "ERR_MODULE_NOT_FOUND",
    });

  const load = (modules: Record<string, unknown>) =>
    new ToolCompilerLoader((name) =>
      name in modules
        ? Promise.resolve(modules[name])
        : Promise.reject(missing(name)),
    ).load();

  it("carrega o typescript instalado", async () => {
    const result = await new ToolCompilerLoader().load();
    if (!result.success) throw result.error;
    assert.equal(result.value.version, ts.version);
  });

  it("usa o typescript6 quando o typescript não traz a API", async () => {
    const result = await load({
      typescript: { version: "7.1.2", default: { version: "7.1.2" } },
      "@typescript/typescript6": { default: ts },
    });
    if (!result.success) throw result.error;
    assert.equal(result.value, ts);
  });

  it("diz o que instalar quando nenhum serve", async () => {
    for (const modules of [{}, { typescript: { version: "7.1.2" } }]) {
      const result = await load(modules);
      assert.equal(result.success, false);
      if (!result.success) {
        assert.match(result.error.detail, /npm install -D typescript@6/);
        assert.match(result.error.detail, /@typescript\/typescript6/);
      }
    }
  });

  it("não esconde um typescript quebrado", async () => {
    const result = await new ToolCompilerLoader(() =>
      Promise.reject(new Error("broken install")),
    ).load();
    assert.equal(result.success, false);
    if (!result.success) assert.match(result.error.detail, /broken install/);
  });
});
