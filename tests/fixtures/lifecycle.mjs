import assert from "node:assert/strict"
import fs from "node:fs/promises"
import path from "node:path"
import { pathToFileURL } from "node:url"
import { setTimeout as sleep } from "node:timers/promises"

const load = file => import(pathToFileURL(path.resolve(file)).href)
const fixture = await fs.readFile(new URL("./legacy-plugin.js", import.meta.url), "utf8")
const key = "flat/legacy.js"
const only = name => `export default class extends plugin { constructor() { super({name:${JSON.stringify(name)}}) } }`
async function until(predicate) {
  const end = Date.now() + 14000
  while (!predicate() && Date.now() < end) await sleep(100)
  assert.ok(predicate(), "watcher 未在时限内完成")
}

async function run() {
  globalThis.history = []
  const { default: Yunzai } = await load("lib/bot.js")
  globalThis.Bot = new Yunzai()
  globalThis.redis = { multi: () => ({ incrBy() {}, async exec() {} }) }
  const { default: loader } = await load("lib/plugins/loader.js")
  const { default: handler } = await load("lib/plugins/handler.js")
  const hot = process.argv[2] === "watch"
  const ownedFile = "src/plugins/system/friend.ts"
  async function write(file, source) {
    const destination = path.join("plugins", file)
    await fs.mkdir(path.dirname(destination), { recursive: true })
    await fs.writeFile(destination, source)
  }
  await write(key, fixture)
  await write("indexpkg/index.js", `export const apps = { defined: class extends plugin { constructor(){ super({name:'apps'}) } } }; export default class {constructor(){throw Error('ignored')}}`)
  await write("indexpkg/unused.js", "throw Error('index priority')")
  await write("flat/named.js", only("named").replace("export default class", "export class Named"))
  await write("flat/missing.js", `import "no-such-trss-compat-fixture"`)
  if (hot) {
    await write("flat/legacy.ts", only("shadowed"))
    await write("flat/types.d.ts", "declare const x: number")
    await write("flat/空 格#号.ts", only("native TS"))
    await write("indexpkg/index.ts", only("shadowed-index"))
    await write("typed/index.ts", only("typed-index"))
    await write("typed/unused.ts", "throw Error('index.ts priority')")
    await write("system/friend.js", `export { default } from '../../dist/plugins/system/friend.js'`)
    await fs.writeFile(ownedFile, only("owned-1"))
  }
  const files = await loader.getPlugins()
  assert.ok(files.some(entry => entry.name === "indexpkg" && entry.path.endsWith("/index.js")))
  await loader.load()
  assert.ok(loader.priority.some(entry => entry.name === "apps"))
  assert.ok(loader.priority.some(entry => entry.name === "named"))
  assert.equal(await handler.call("fixture.query", {}), "legacy-v1")
  const replies = []
  await loader.deal({ self_id: "test", user_id: "guest", post_type: "message", message_type: "private", message: [{ type: "text", text: "#fixture" }], reply: msg => { replies.push(msg) } })
  assert.deepEqual(replies, ["legacy-v1"])
  const task = loader.taskMap.get(key).values().next().value
  assert.ok(task.job.nextInvocation())
  await task.job.invoke()
  const initialized = [...history]
  await write(key, fixture.replace("legacy-v1", "legacy-v2"))
  await loader.changePlugin(key)
  assert.equal(await handler.call("fixture.query", {}), "legacy-v2")
  const beforeError = loader.priority.find(entry => entry.key === key)
  await write(key, "throw Error('fixture reload failure')")
  await sleep(10)
  await loader.changePlugin(key)
  assert.equal(loader.priority.find(entry => entry.key === key), beforeError)
  assert.equal(await handler.call("fixture.query", {}), "legacy-v2")
  assert.ok(history.includes("restore:legacy-v2"))
  assert.equal(loader.task.filter(item => item.name === "fixture-task").length, 1)
  await loader.unloadPlugin(key, true)
  assert.equal(handler.has("fixture.query"), false)
  assert.equal(loader.taskMap.has(key), false)
  assert.equal(loader.task.length, 0)
  if (hot) {
    assert.equal(loader.priority.filter(entry => entry.key === "system/friend.js").length, 1)
    assert.ok(loader.priority.some(entry => entry.name === "typed-index"))
    assert.ok(loader.priority.some(entry => entry.name === "native TS"))
    assert.ok(!loader.priority.some(entry => entry.name.startsWith("shadowed")))
    assert.ok(files.findIndex(entry => entry.name === "typed") > files.findIndex(entry => entry.name === "indexpkg"))
    await write("flat/promote.ts", only("before-promotion"))
    await loader.addPluginFile("flat", "promote.ts")
    await write("flat/promote.js", "throw Error('promotion failed')")
    await loader.addPluginFile("flat", "promote.js")
    assert.ok(loader.priority.some(entry => entry.name === "before-promotion"))
    await write("flat/promote.js", only("after-promotion"))
    await loader.changePlugin("flat/promote.js")
    assert.ok(loader.priority.some(entry => entry.name === "after-promotion"))
    assert.ok(!loader.priority.some(entry => entry.name === "before-promotion"))
    await sleep(500)
    Bot.emit("online")
    const find = name => loader.priority.find(entry => entry.name === name)
    await write("typed/index.ts", only("typed-live"))
    await until(() => find("typed-live"))
    await fs.unlink("plugins/typed/index.ts")
    await until(() => !find("typed-live"))
    await write("typed/index.ts", only("typed-restored"))
    await until(() => find("typed-restored"))
    await fs.writeFile(ownedFile, only("owned-2"))
    await until(() => find("owned-2"))
    assert.ok(!find("owned-1"))
    await fs.unlink(ownedFile)
    await until(() => !find("owned-2"))
    await fs.writeFile(ownedFile, only("owned-3"))
    await until(() => find("owned-3"))
    await write("flat/空 格#号.ts", only("reload TS"))
    await until(() => find("reload TS"))
    await fs.unlink("plugins/flat/空 格#号.ts")
    await until(() => !find("reload TS"))
    await fs.writeFile(ownedFile, only("manual-refresh"))
    await loader.load(true)
    assert.ok(find("manual-refresh"))
    assert.equal(loader.priority.filter(entry => entry.key === "system/friend.js").length, 1)
  }
  for (const watcher of Object.values(loader.watcher)) await watcher.close()
  return { initialized, history, replies }
}
try { console.log(`FIXTURE_RESULT=${JSON.stringify(await run())}`); process.exit(0) }
catch (error) { console.error(error); process.exit(1) }
