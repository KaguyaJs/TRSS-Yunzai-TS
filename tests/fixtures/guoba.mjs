import assert from "node:assert/strict"
import path from "node:path"
import { pathToFileURL } from "node:url"

const load = file => import(pathToFileURL(path.resolve(file)).href)
try {
  globalThis.Bot = new (await load("lib/bot.js")).default()
  globalThis.redis = { multi: () => ({ incrBy() {}, async exec() {} }) }
  const { default: loader } = await load("lib/plugins/loader.js")
  await loader.load()
  assert.equal(loader.priority.length, 1)
  assert.equal(loader.priority[0].name, "锅巴帮助")
  const replies = []
  for (const user_id of ["stranger", "guest"]) await loader.deal({
    self_id: "main", user_id, message_type: "private", post_type: "message", message: [{ type: "text", text: "#锅巴帮助" }],
    reply: msg => { replies.push(msg) },
  })
  assert.equal(replies[0], "暂无权限，只有主人才能操作")
  assert.match(replies[1][0], /锅巴帮助/)
  console.log(`FIXTURE_RESULT=${JSON.stringify(replies)}`)
  process.exit(0)
} catch (error) { console.error(error); process.exit(1) }
