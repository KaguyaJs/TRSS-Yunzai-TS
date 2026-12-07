import test from "node:test"
import fs from "node:fs/promises"
import path from "node:path"
import { execFileSync, spawnSync } from "node:child_process"
import assert from "node:assert/strict"
import { fixture, root } from "../support/project.ts"

test("独立 ESM 包通过 trss-yunzai 包名及旧 JS 子路径消费类型，无 paths 重定向", async context => {
  const project = await fixture(context, false, false)
  const link = process.platform === "win32" ? "junction" : "dir"
  await fs.symlink(root, path.join(project.directory, "node_modules/trss-yunzai"), link)
  await fs.mkdir(path.join(project.directory, "node_modules/@types"))
  await fs.symlink(await fs.realpath(path.join(root, "node_modules/@types/node")), path.join(project.directory, "node_modules/@types/node"), link)
  await project.write("package.json", JSON.stringify({ name: "external-types-fixture", private: true, type: "module" }))
  await project.write("tsconfig.json", JSON.stringify({ compilerOptions: { module: "NodeNext", target: "ES2024", strict: true, noEmit: true, types: ["node"] }, files: ["consumer.ts"] }))
  await project.write("consumer.ts", `import Plugin, { Bot, segment, Renderer, type MessageEvent } from 'trss-yunzai'
import Legacy from 'trss-yunzai/lib/plugins/plugin.js'
import { Restart } from 'trss-yunzai/plugins/other/restart.js'
export class External extends Plugin<MessageEvent> { echo(){ logger.info(Bot.uin, Renderer.dir); return this.reply(segment.at(this.e.user_id)) } }
const same: typeof Legacy = plugin
const restart: InstanceType<typeof Legacy> = new Restart()
void [same, restart]
`)
  const compiler = [path.join(root, "node_modules/typescript/bin/tsc"), "--pretty", "false"]
  execFileSync(process.execPath, compiler, { cwd: project.directory, stdio: "inherit" })
  await project.write("consumer.ts", `import { friend } from 'trss-yunzai/plugins/system/friend.js'
const typed: Promise<void> = new friend().accept()
// @ts-expect-error accept 没有参数，退化为 any 时此断言会令测试失败。
new friend().accept("wrong")
void typed
`)
  execFileSync(process.execPath, compiler, { cwd: project.directory, stdio: "inherit" })
  await project.write("probe.mjs", `import assert from 'node:assert/strict'
import Plugin, { Bot, renderer, segment } from 'trss-yunzai'
import Legacy from 'trss-yunzai/lib/plugins/plugin.js'
assert.strictEqual(Plugin, Legacy)
assert.deepEqual(segment.raw(1), { type: 'raw', data: 1 })
for (const value of [Bot, renderer, globalThis.Bot, globalThis.logger, globalThis.redis]) assert.equal(value, undefined)
`)
  const result = spawnSync(process.execPath, ["probe.mjs"], { cwd: project.directory, encoding: "utf8", timeout: 10000 })
  assert.equal(result.status, 0, result.stderr)
})
