import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import ts from "typescript"
import { stripTypeScriptTypes } from "node:module"
import { upstreamFiles, upstreamModules, readUpstream } from "../tests/support/upstream.ts"

const root = path.resolve(import.meta.dirname, "..")

function runtimeNames(source: ts.SourceFile) {
  const names: string[] = []
  function collect(binding: ts.BindingName) {
    if (ts.isIdentifier(binding)) names.push(binding.text)
    else for (const element of binding.elements) if (!ts.isOmittedExpression(element)) collect(element.name)
  }
  for (const statement of source.statements) {
    if (ts.isExportAssignment(statement)) names.push("default")
    else if (ts.isExportDeclaration(statement)) {
      assert.ok(statement.exportClause && ts.isNamedExports(statement.exportClause), source.fileName)
      names.push(...statement.exportClause.elements.map(element => element.name.text))
    } else if (ts.canHaveModifiers(statement)) {
      const modifiers = ts.getModifiers(statement)
      if (!modifiers?.some(item => item.kind === ts.SyntaxKind.ExportKeyword)) continue
      if (modifiers.some(item => item.kind === ts.SyntaxKind.DefaultKeyword)) names.push("default")
      else if (ts.isVariableStatement(statement)) for (const declaration of statement.declarationList.declarations) collect(declaration.name)
      else if ((ts.isClassDeclaration(statement) || ts.isFunctionDeclaration(statement)) && statement.name) names.push(statement.name.text)
    }
  }
  return names.sort()
}
const files = upstreamFiles.filter(file => /\.[cm]?js$/.test(file))
for (const name of files) {
  const file = path.join(root, name)
  const text = fs.readFileSync(file, "utf8")
  const original = readUpstream(name).toString("utf8")
  if (!upstreamModules.includes(name)) {
    assert.equal(text.replaceAll("\r\n", "\n"), original.replaceAll("\r\n", "\n"), name)
    continue
  }
  const expected = runtimeNames(ts.createSourceFile(name, original, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS))
  const implementation = path.join(root, "src", name.replace(/\.js$/, ".ts"))
  const output = path.join(root, "dist", name)
  const target = path.relative(path.dirname(file), name === "app.js" ? implementation : output).split(path.sep).join("/")
  const specifier = target.startsWith(".") ? target : `./${target}`
  assert.match(text, /^\/\/ 兼容.*入口/m, name)
  assert.ok(fs.statSync(output).isFile() && fs.statSync(output.replace(/\.js$/, ".d.ts")).isFile(), name)
  const program = fs.readFileSync(implementation, "utf8")
  assert.doesNotMatch(program, /@ts-(?:ignore|nocheck)\b|\bas\s+(?:any\b|unknown\s+as\b)/, name)
  const stripped = stripTypeScriptTypes(program)
  assert.deepEqual(runtimeNames(ts.createSourceFile(implementation, stripped, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)), expected, name)
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  if (!expected.length) {
    const [statement] = source.statements
    assert.ok(source.statements.length === 1 && statement && ts.isImportDeclaration(statement) && !statement.importClause &&
      ts.isStringLiteral(statement.moduleSpecifier) && statement.moduleSpecifier.text === specifier, name)
  } else {
    const names: string[] = []
    for (const statement of source.statements) {
      assert.ok(ts.isExportDeclaration(statement) && statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier) &&
        statement.moduleSpecifier.text === specifier && statement.exportClause && ts.isNamedExports(statement.exportClause), name)
      names.push(...statement.exportClause.elements.map(binding => binding.name.text))
    }
    assert.deepEqual(names.sort(), expected, name)
  }
}
console.log(`${upstreamModules.length} 个 JS 兼容入口、${files.length - upstreamModules.length} 个原样工具配置通过`)
