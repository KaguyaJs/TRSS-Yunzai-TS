import test from "node:test"
import assert from "node:assert/strict"
import { existsSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { fixture, scenario } from "../support/project.ts"

const repository = process.env.TRSS_TEST_GUOBA_REPO ?? ""
const commit = "eab9cb27c0a4af105307568a84fee33ba6413b95"
test("Guoba-Plugin 1.4.2 原版帮助模块，旧版/新版权限与回复对照（平台服务 mock）", { skip: !existsSync(repository) && "未提供指定版本的可选 Git 参考库" }, async context => {
  const plugin = execFileSync("git", ["-C", repository, "show", `${commit}:apps/helper.js`])
  const metadata = execFileSync("git", ["-C", repository, "show", `${commit}:package.json`])
  const result = []
  for (const original of [true, false]) {
    const project = await fixture(context, original, false)
    const folder = "plugins/guoba-plugin"
    await project.write(`${folder}/package.json`, metadata)
    await project.write(`${folder}/apps/helper.js`, plugin)
    await project.write(`${folder}/models/platform.js`, "export const cfg = { get: () => false }; export const _paths = {}")
    await project.write(`${folder}/models/utils.js`, "export function sendToMaster(){throw Error('unexpected real notification')}")
    await project.write(`${folder}/index.js`, "export { GuobaHelp } from './apps/helper.js'")
    result.push(await scenario(project.directory, "guoba.mjs"))
  }
  assert.deepEqual(result[0], result[1])
})
