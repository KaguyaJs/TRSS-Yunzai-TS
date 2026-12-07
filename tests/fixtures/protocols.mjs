import http from "node:http"
import { once } from "node:events"
import path from "node:path"
import { pathToFileURL } from "node:url"
import assert from "node:assert/strict"

const load = file => import(pathToFileURL(path.resolve(file)).href)
const requests = []
const api = http.createServer(async (request, response) => {
  let body = ""
  for await (const chunk of request) body += chunk
  const action = request.url.slice(1)
  requests.push({ action, auth: request.headers.authorization, self: request.headers["satori-user-id"], platform: request.headers["satori-platform"], data: JSON.parse(body) })
  const result = {
    get_login_info: { data: { uin: "0402", nickname: "fixture" } },
    get_impl_info: { data: { impl_name: "fixture", impl_version: "1" } },
    get_friend_list: { data: { friends: [{ user_id: "42" }] } },
    get_group_list: { data: { groups: [{ group_id: "123" }] } },
    get_friend_info: { data: { friend: { user_id: "42", nickname: "f" } } },
    get_group_member_list: { data: { members: [{ user_id: "42" }] } },
    send_group_message: { data: { message_seq: 12 } },
    "user.channel.create": { id: "dm" },
    "message.create": [{ id: "m" }],
  }[action] || { data: {} }
  response.end(action === "bad-json" ? "{" : JSON.stringify(result))
})

try {
  api.listen(0, "127.0.0.1"); await once(api, "listening")
  const base = `http://127.0.0.1:${api.address().port}`
  globalThis.Bot = new (await load("lib/bot.js")).default()
  await load("plugins/adapter/Milky.js"); await load("plugins/adapter/Satori.js")
  const [milky, satori] = Bot.adapter
  milky.defaultTimeout = 5000
  await milky.onConnect(null, base)
  const account = Bot["0402"]
  assert.equal(account.uin, "0402")
  const descriptor = Object.getOwnPropertyDescriptor(account, "pickUser")
  assert.equal(descriptor.enumerable, false)
  assert.equal(account.pickUser, account.pickFriend)
  await account.getFriendMap(); await account.getGroupMap()
  assert.equal((await account.pickFriend("42").getInfo()).nickname, "f")
  const group = account.pickGroup("123")
  assert.ok((await group.getMemberMap()).has("42"))
  const sent = await group.sendMsg(["test", { type: "at", qq: "42" }]); assert.equal(sent.data.message_seq, 12)
  let observed
  Bot.once("message.group.normal", event => { observed = event })
  milky.handleEvent({ self_id: "0402", event_type: "message_receive", data: { message_scene: "group", sender_id: "42", peer_id: "123", message_seq: 12, segments: [{ type: "text", data: { text: "test" } }] } }, null, base)
  assert.equal(observed.raw_message, "test")
  assert.equal(observed.member.is_friend, true)
  const failed = await milky.callApi(base, "mock", "bad-json")
  assert.equal(failed.retcode, -1)
  await milky.onConnect(null, base)
  assert.equal(account, Bot["0402"])
  satori.httpEndpoint = base; satori.platform = "local"; satori.token = "mock"
  const login = satori.ensureBot({ user: { id: "tiny" }, platform: "local" })
  const reply = await login.pickFriend("001").sendMsg(["hi", { type: "at", qq: "all" }])
  assert.equal(reply[0].id, "m")
  assert.deepEqual(requests.find(packet => packet.action === "message.create"), { action: "message.create", auth: "Bearer mock", self: "tiny", platform: "local", data: { channel_id: "dm", content: 'hi<at type="all"/>' } })
  console.log(`FIXTURE_RESULT=${JSON.stringify({ sent, reply, raw: observed.raw_message, sender: observed.sender.user_id })}`)
  process.exitCode = 0
} catch (error) { console.error(error); process.exitCode = 1 }
finally { await new Promise(resolve => api.close(resolve)) }
