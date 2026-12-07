import { execFileSync } from "node:child_process"
import fs from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"

const root = path.resolve(import.meta.dirname, "..")
const runtimePaths = [
  "README.md", "LICENSE", "CHANGELOG.md", ".npmrc", ".puppeteerrc.cjs", "prettier.config.js", "pnpm-lock.yaml", "pnpm-workspace.yaml",
  "config/pm2.yaml", ":(glob)config/default_config/*.yaml", "data/.gitignore", "temp/.gitignore", "resources/http/File/404.jpg", "resources/http/File/timeout.jpg",
  ":(glob)lib/**/*.js", ":(glob)lib/modules/*/package.json", ":(glob)lib/modules/*.patch", "lib/tools/docker.sh",
  ...["adapter", "other", "system", "example"].map(name => `:(glob)plugins/${name}/*.js`),
  ":(glob)renderers/**/*.js", ":(glob)renderers/*/config_default.yaml", ":(glob)renderers/*/LICENSE",
  "types/index.d.ts", "types/global.d.ts", "examples/README.md", "examples/typed-plugin/index.ts", "examples/legacy-plugin/index.js",
]

function tracked(...patterns: string[]) {
  return execFileSync("git", ["ls-files", "-z", "--", ...patterns], { cwd: root, encoding: "utf8" }).split("\0").filter(Boolean)
}

export async function stageRelease(destination: string) {
  const directory = path.resolve(destination)
  await fs.mkdir(directory)
  async function copy(file: string) {
    const target = path.join(directory, file)
    await fs.mkdir(path.dirname(target), { recursive: true })
    await fs.copyFile(path.join(root, file), target)
  }
  for (const file of tracked(...runtimePaths)) await copy(file)
  for (const file of tracked(":(glob)src/**/*.ts")) {
    if (file.endsWith(".d.ts")) continue
    const base = path.join("dist", file.slice("src/".length, -3))
    await copy(base + ".js")
    await copy(base + ".d.ts")
  }
  const manifest = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8"))
  const { app, dev, start, stop, restart, log } = manifest.scripts
  manifest.scripts = { app, dev, web: "node lib/tools/web.js", start, stop, restart, log }
  await fs.writeFile(path.join(directory, "package.json"), JSON.stringify(manifest, null, 2) + "\n")
  const ignore = await fs.readFile(path.join(root, ".gitignore"), "utf8")
  await fs.writeFile(path.join(directory, ".gitignore"), ignore.replace(/^\/dist\/\r?\n/m, ""))
  await fs.writeFile(path.join(directory, "app.js"), '// 兼容启动入口，发布版运行 dist 中的编译产物。\nimport "./dist/app.js"\n')
}

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const directory = process.argv[2]
  if (!directory) throw new Error("请指定一个尚不存在的发布目录")
  await stageRelease(directory)
}
