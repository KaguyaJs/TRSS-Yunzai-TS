import test from "node:test"
import assert from "node:assert/strict"
import { fixture, scenario } from "../support/project.ts"

test("传统 JS 目录、具名、apps、缺失依赖、定时任务、刷新失败回滚与原版一致", async context => {
  const original = await fixture(context, true, false)
  const current = await fixture(context, false, false)
  assert.deepEqual(await scenario(current.directory, "lifecycle.mjs"), await scenario(original.directory, "lifecycle.mjs", "baseline"))
})

test("Chokidar 实际变更：JS 优先、TS 去重、桥接缓存、删除及重新创建", async context => {
  const current = await fixture(context, false, false)
  await current.write("config/config/bot.yaml", "file_watch: true\nupdate_time: 0\nrestart_time: 0\nlog_level: off\n")
  await scenario(current.directory, "lifecycle.mjs", "watch")
})
