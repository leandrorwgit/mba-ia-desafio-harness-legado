import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import madge from 'madge'
import ts from 'typescript'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const violations = []
const run = (id, args, opts = {}) => {
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', ...opts })
  if (result.status !== 0) {
    const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`
    let files = [...new Set([...output.matchAll(/((?:api|web)[/\\][\w./\\-]+\.(?:tsx?|jsx?|mts|cts|mjs|cjs|json))(?::\d+)?/gm)].map((m) => m[1].replaceAll('\\', '/')))]
    if (id === 'G3') files = [...new Set([...files, ...[...output.matchAll(/(?:^|\s)(src[/\\][\w./\\-]+\.test\.ts)/gm)].map((m) => `api/${m[1].replaceAll('\\', '/')}`)])]
    if (files.length) files.forEach((file) => violations.push(`${id} ${file}`))
    else violations.push(`${id} ${id === 'G1' ? 'api/ web/' : 'execução'}: ${output.trim().split('\n').at(-1)}`)
  }
}

const nodeBin = (...parts) => path.join(root, ...parts)

function sourceFiles(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory()
    ? ['node_modules', 'dist', '.balcao'].includes(entry.name) ? [] : sourceFiles(path.join(dir, entry.name))
    : /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/.test(entry.name) ? [path.join(dir, entry.name)] : [])
}

function inside(file, dir) {
  const relative = path.relative(path.join(root, dir), file)
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

function rule(id, dirs, predicate) {
  for (const dir of dirs) for (const file of sourceFiles(path.join(root, dir))) {
    const content = readFileSync(file, 'utf8')
    if (predicate(content, file)) violations.push(`${id} ${path.relative(root, file).replaceAll('\\', '/')}`)
  }
}

function importsIn(file) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  const specifiers = []
  const add = (node) => { if (node && ts.isStringLiteralLike(node)) specifiers.push(node.text) }
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) add(node.moduleSpecifier)
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) add(node.moduleReference.expression)
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) add(node.argument.literal)
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === 'require'))) add(node.arguments[0])
    ts.forEachChild(node, visit)
  }
  visit(source)
  return specifiers
}

function hasEnvAccess(file, kind) {
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
  let found = false
  const visit = (node) => {
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const property = ts.isPropertyAccessExpression(node) ? node.name.text : node.argumentExpression && ts.isStringLiteralLike(node.argumentExpression) ? node.argumentExpression.text : undefined
      const base = node.expression
      const processEnv = ts.isIdentifier(base) && base.text === 'process'
      const importMeta = ts.isMetaProperty(base) && base.keywordToken === ts.SyntaxKind.ImportKeyword && base.name.text === 'meta'
      if (property === 'env' && (kind === 'process' ? processEnv : importMeta)) found = true
    }
    if (!found) ts.forEachChild(node, visit)
  }
  visit(source)
  return found
}

const apiConfigPath = path.join(root, 'api/tsconfig.json')
const apiConfig = ts.readConfigFile(apiConfigPath, ts.sys.readFile)
const apiOptions = ts.parseJsonConfigFileContent(apiConfig.config, ts.sys, path.dirname(apiConfigPath)).options
function resolvesInside(file, specifier, options, base) {
  const resolved = ts.resolveModuleName(specifier, file, options, ts.sys).resolvedModule?.resolvedFileName
  const absolute = resolved && path.resolve(resolved)
  return Boolean(absolute && (absolute === base || absolute.startsWith(`${base}${path.sep}`)))
}
function importRule(id, dirs, predicate) {
  for (const dir of dirs) for (const file of sourceFiles(path.join(root, dir))) {
    if (importsIn(file).some((specifier) => predicate(file, specifier))) violations.push(`${id} ${path.relative(root, file).replaceAll('\\', '/')}`)
  }
}

run('G1', [nodeBin('node_modules/typescript/bin/tsc'), '-p', 'api/tsconfig.json', '--noEmit'])
run('G1', [nodeBin('node_modules/typescript/bin/tsc'), '-p', 'web/tsconfig.json', '--noEmit'])
run('G2', [nodeBin('node_modules/eslint/bin/eslint.js'), 'api/src', 'web/src', '--max-warnings=0'])
run('G3', [nodeBin('node_modules/vitest/vitest.mjs'), 'run'], { cwd: path.join(root, 'api') })
importRule('G4', ['api/src/http'], (file, specifier) => specifier === '@prisma/client' || resolvesInside(file, specifier, apiOptions, path.join(root, 'api/src/repositories')))
rule('G5', ['api/src'], (_, file) => !inside(file, 'api/src/config') && hasEnvAccess(file, 'process'))
rule('G5', ['web/src'], (_, file) => !inside(file, 'web/src/config') && hasEnvAccess(file, 'meta'))
importRule('G6', ['api/src/services'], (file, specifier) => specifier === 'express' || specifier === 'multer' || resolvesInside(file, specifier, apiOptions, path.join(root, 'api/src/http')))
importRule('G7', ['api/src', 'web/src'], (file, specifier) => !inside(file, 'api/src/integrations') && (specifier === 'openai' || specifier.startsWith('openai/')))
const webConfigPath = path.join(root, 'web/tsconfig.json')
const webConfig = ts.readConfigFile(webConfigPath, ts.sys.readFile)
const webOptions = ts.parseJsonConfigFileContent(webConfig.config, ts.sys, path.dirname(webConfigPath)).options
const apiRoot = path.join(root, 'api')
importRule('G8', ['web'], (file, specifier) => resolvesInside(file, specifier, webOptions, apiRoot))
for (const [dir, tsConfig] of [['api/src', 'api/tsconfig.json'], ['web/src', 'web/tsconfig.json']]) {
  try {
    const graph = await madge(path.join(root, dir), { fileExtensions: ['ts', 'tsx', 'mts', 'cts', 'js', 'jsx', 'mjs', 'cjs'], tsConfig: path.join(root, tsConfig) })
    for (const cycle of graph.circular()) for (const file of cycle) violations.push(`G9 ${path.posix.join(dir, file.replaceAll('\\', '/'))}`)
  } catch (error) {
    violations.push(`G9 ${dir}: ${error instanceof Error ? error.message : String(error)}`)
  }
}
const knip = spawnSync(process.execPath, [nodeBin('node_modules/knip/bin/knip.js'), '--no-progress'], { cwd: root, encoding: 'utf8' })
if (knip.status !== 0) {
  const output = `${knip.stdout ?? ''}\n${knip.stderr ?? ''}`
  const rows = output.split(/\r?\n/)
  for (const row of rows) {
    const dependency = row.match(/^([^\s]+)\s+((?:api|web)\/package\.json|package\.json):\d+:\d+/)
    if (dependency) violations.push(`G10 ${dependency[2].replace(/:\d+:\d+$/, '')} ${dependency[1]}`)
    const source = row.match(/((?:api|web)\/[\w./-]+\.(?:tsx?|jsx?|mts|cts|mjs|cjs))(?::\d+:\d+)?/)
    if (source) violations.push(`G10 ${source[1]}`)
  }
  if (!violations.some((v) => v.startsWith('G10 '))) violations.push(`G10 execução: ${rows.find((r) => r.trim()) || 'Knip falhou'}`)
}
// Project guard: route components use the shared API transport for credentials and base URLs.
rule('P1', ['web/src'], (s, f) => !inside(f, 'web/src/api') && /\bfetch\s*\(/.test(s))
// Project guard: upload storage paths are configurable and isolated by checkout.
rule('P2', ['api/src'], (s, f) => !inside(f, 'api/src/config') && /['"]\/tmp\/balcao\/uploads['"]/.test(s))

if (violations.length) {
  console.error([...new Set(violations)].sort().join('\n'))
  process.exitCode = 1
} else console.log('Todos os gates passaram.')
