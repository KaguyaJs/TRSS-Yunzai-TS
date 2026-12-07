import fs from "node:fs/promises"
import { existsSync } from "node:fs"
import path from "node:path"
import os from "node:os"
import { spawn } from "node:child_process"
import { once } from "node:events"
import assert from "node:assert/strict"
import type { TestContext } from "node:test"
import { stageRelease } from "../../scripts/release.ts"
import { readUpstream, upstreamFiles } from "./upstream.ts"

export const root = path.resolve(import.meta.dirname, "../..")

export async function fixture(test: TestContext, baseline = false, builtins = true, compiled = false) {
  const parent = await fs.realpath(os.tmpdir())
  const temporary = await fs.mkdtemp(path.join(parent, "TRSS 迁移-"))
  test.after(async () => {
    const resolved = await fs.realpath(temporary)
    assert.equal(path.dirname(resolved), parent)
    assert.ok(path.basename(resolved).startsWith("TRSS 迁移-"))
    await fs.rm(resolved, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  })
  const directory = compiled ? path.join(temporary, "release") : temporary
  const write = async (name: string, content: string | Buffer) => {
    const file = path.resolve(directory, name)
    assert.ok(file.startsWith(directory + path.sep))
    await fs.mkdir(path.dirname(file), { recursive: true })
    await fs.writeFile(file, content)
  }
  if (compiled) await stageRelease(directory)
  else for (const name of upstreamFiles.filter(file => file === "app.js" || file === "package.json" ||
    /^(?:config\/default_config|resources\/http|lib|plugins|renderers)\//.test(file))) {
    if (!builtins && name.startsWith("plugins/")) continue
    const data = baseline ? readUpstream(name) : await fs.readFile(path.join(root, name))
    await write(name, data)
  }
  if (!baseline && !compiled) {
    await fs.cp(path.join(root, "src"), path.join(directory, "src"), { recursive: true })
  }
  const deps: { dependencies: Record<string, string> } = JSON.parse(await fs.readFile(path.join(directory, "package.json"), "utf8"))
  await fs.mkdir(path.join(directory, "node_modules"))
  await fs.mkdir(path.join(directory, "plugins"), { recursive: true })
  for (const [name, spec] of Object.entries(deps.dependencies)) {
    const target = spec.startsWith("link:") ? path.join(directory, spec.slice(5)) : await fs.realpath(path.join(root, "node_modules", name))
    await fs.symlink(target, path.join(directory, "node_modules", name), process.platform === "win32" ? "junction" : "dir")
  }
  await write("config/config/bot.yaml", "file_watch: false\nupdate_time: 0\nrestart_time: 0\nupdate_cron: null\nrestart_cron: null\nstop_cron: null\nstart_cron: null\nonline_msg_exp: 0\nlog_level: off\n")
  await write("config/config/milky.yaml", "enable: false\n")
  await write("config/config/satori.yaml", "enable: false\n")
  await write("config/config/other.yaml", "masterQQ: ['001', guest]\nmaster: ['main:guest']\n")
  await write("config/config/server.yaml", "port: 0\nurl: http://127.0.0.1\nauth: {Authorization: fixture-only}\nredirect: /denied\nhttps: null\n")
  await write("config/config/redis.yaml", "host: 127.0.0.2\nport: 0\npath: fixture-no-redis\ndb: 15\n")
  return { directory, write }
}

export const fixturePath = (name: string) => path.join(root, "tests/fixtures", name)

export function isolatedEnv(): NodeJS.ProcessEnv {
  const env = { ...process.env }
  for (const key of ["FORCE_TTY", "app_type", "NODE_OPTIONS", "NODE_PATH"]) delete env[key]
  return env
}

export async function scenario(directory: string, name: string, ...args: string[]) {
  const preload = existsSync(path.join(directory, "src/host.ts")) ? ["--import", "./src/host.ts"] : []
  const child = spawn(process.execPath, [...preload, fixturePath(name), ...args], { cwd: directory, env: isolatedEnv(), stdio: ["ignore", "pipe", "pipe"], windowsHide: true })
  let output = ""
  let error = ""
  child.stdout.on("data", chunk => { output += chunk })
  child.stderr.on("data", chunk => { error += chunk })
  const timeout = setTimeout(() => child.kill(), 90000)
  try {
    const [code] = await once(child, "close")
    assert.equal(code, 0, `${name}: ${error}\n${output}`)
    const result = output.split(/\r?\n/).find(line => line.startsWith("FIXTURE_RESULT="))
    assert.ok(result, `${name} 未到达断言终点: ${error}\n${output}`)
    return JSON.parse(result.slice("FIXTURE_RESULT=".length)) as unknown
  } finally { clearTimeout(timeout) }
}
