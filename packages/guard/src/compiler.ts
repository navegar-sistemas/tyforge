import { ToolCompilerLoader } from "tyforge/tools/compiler-loader";

const loaded = await new ToolCompilerLoader().load();
if (!loaded.success) {
  console.error(`tyforge-guard: ${loaded.error.detail}`);
  process.exit(1);
}

/** Compiler API installed in the project that runs the guard. */
export const compiler = loaded.value;
