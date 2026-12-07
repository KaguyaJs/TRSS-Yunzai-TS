import path from "node:path"
import { pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const load = file => import(pathToFileURL(path.resolve(file)).href)
try {
  const cpu = process.cpuUsage()
  const start = performance.now()
  globalThis.Bot = new (await load("lib/bot.js")).default()
  const core = performance.now()
  const { default: loader } = await load("lib/plugins/loader.js")
  await loader.load()
  const loaded = performance.now()
  let count = 0
  Bot.on("message", () => count++)
  for (let index = 0; index < 10000; index++) Bot.em("message.group.normal", { self_id: "fixture" })
  const done = performance.now()
  const usage = process.cpuUsage(cpu)
  assert.equal(count, 10000)
  assert.ok(loader.pluginCount > 0)
  console.log(`FIXTURE_RESULT=${JSON.stringify({ coreMs: core - start, pluginMs: loaded - core, dispatchMs: done - loaded, cpuMs: (usage.user + usage.system) / 1000, rssMiB: process.memoryUsage().rss / 1048576 })}`)
  process.exit(0)
} catch (error) { console.error(error); process.exit(1) }
