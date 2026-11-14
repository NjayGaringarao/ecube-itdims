// Load pure TypeScript domain modules without adding a runtime transpiler dependency.
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import Module from "node:module";
import { fileURLToPath } from "node:url";
const directory = path.dirname(fileURLToPath(import.meta.url));
const cache = new Map();
export function loadTypeScript(file) {
  const absolute = path.resolve(directory, "../../", file);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const mod = new Module(absolute);
  cache.set(absolute, mod);
  mod.filename = absolute;
  mod.paths = Module._nodeModulePaths(path.dirname(absolute));
  const nativeRequire = mod.require.bind(mod);
  mod.require = (specifier) => {
    if (specifier.startsWith("@/") || specifier.startsWith(".")) {
      const target = specifier.startsWith("@/")
        ? path.resolve(directory, "../../src", specifier.slice(2))
        : path.resolve(path.dirname(absolute), specifier);
      return loadTypeScript(
        path.relative(path.resolve(directory, "../../"), `${target}.ts`),
      );
    }
    return nativeRequire(specifier);
  };
  mod._compile(
    ts.transpileModule(fs.readFileSync(absolute, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText,
    absolute,
  );
  return mod.exports;
}
