import test from "node:test"
import assert from "node:assert/strict"
import { fixture, scenario } from "../support/project.ts"

test("同一传统插件和协议输入：导出、对象身份、事件、权限、上下文、Handler、渲染队列和 Level 落盘与原版一致", async context => {
  const original = await fixture(context, true)
  const current = await fixture(context)
  const baseline = await scenario(original.directory, "snapshot.mjs", "baseline")
  assert.deepEqual(await scenario(current.directory, "snapshot.mjs"), baseline)
})
