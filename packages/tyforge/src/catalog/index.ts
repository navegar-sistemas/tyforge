#!/usr/bin/env node

import { fileURLToPath } from "node:url";
import { CatalogCommand } from "./catalog-command";
import { ToolCompilerLoader } from "@tyforge/tools/compiler-loader.tool";
import type { ExceptionValidation } from "@tyforge/exceptions/validation.exception";

function fail(errors: ExceptionValidation[]): void {
  for (const { field, detail } of errors) {
    process.stderr.write(`tyforge-catalog: ${field}: ${detail}\n`);
  }
  process.exitCode = 1;
}

const compiler = await new ToolCompilerLoader().load();
if (!compiler.success) {
  fail([compiler.error]);
} else {
  const result = new CatalogCommand({
    compiler: compiler.value,
    cwd: process.cwd(),
    publishedCatalogPath: fileURLToPath(
      new URL("../type-fields/catalog.json", import.meta.url),
    ),
  }).execute(process.argv.slice(2));
  if (result.success) {
    process.stdout.write(`tyforge-catalog: ${result.value}\n`);
  } else {
    fail(result.error);
  }
}
