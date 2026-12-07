import test from "node:test"
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import fs from "node:fs/promises"
import path from "node:path"
import { once } from "node:events"
import { pathToFileURL } from "node:url"
import { setTimeout as sleep } from "node:timers/promises"
import { WebSocket } from "ws"
import { fixture, fixturePath, isolatedEnv } from "../support/project.ts"
import { mockRedis } from "../support/resp.ts"
import { upstreamFiles } from "../support/upstream.ts"

for (const [entry, compiled] of [[".", false], ["app.js", false], [".", true]] as const) test(`${compiled ? "发布产物" : "免构建源码"} node ${entry}：插件包名、Redis、HTTP、GSUID WS 消息及退出`, async context => {
  const project = await fixture(context, false, true, compiled)
  await assert.rejects(fs.access(path.join(project.directory, compiled ? "src" : "dist")), { code: "ENOENT" })
  if (compiled) {
    const runtimeFiles = new Set([...upstreamFiles, "pnpm-lock.yaml", "types/index.d.ts", "types/global.d.ts", "examples/README.md", "examples/typed-plugin/index.ts", "examples/legacy-plugin/index.js"])
    const extra = new Set([...runtimeFiles].map(file => file.split("/")[0]))
    for (const expected of runtimeFiles) assert.ok((await fs.stat(path.join(project.directory, expected))).isFile(), expected)
    extra.add("dist")
    extra.add("node_modules")
    assert.deepEqual((await fs.readdir(project.directory)).sort(), [...extra].sort())
  }
  const mock = await mockRedis()
  let output = ""
  let ws: WebSocket | undefined
  let child: ReturnType<typeof spawn> | undefined
  try {
    await project.write("config/config/redis.yaml", `host: 127.0.0.1\nport: ${mock.port}\ndb: 15\npath: fixture-no-redis\n`)
    await project.write("plugins/probe/package.json", JSON.stringify({ name: "external-probe", type: "module" }))
    await project.write("plugins/probe/index.js", await fs.readFile(fixturePath("boot-probe.js")))
    child = spawn(process.execPath, ["--import", pathToFileURL(fixturePath("loopback.mjs")).href, entry], { cwd: project.directory, env: isolatedEnv(), stdio: ["ignore", "pipe", "pipe"], windowsHide: true })
    const stopped = once(child, "close")
    child.stdout?.on("data", chunk => { output += chunk })
    child.stderr?.on("data", chunk => { output += chunk })
    let ready: { port: number; paths: string[]; file: string; adapters: number; redis: string } | undefined
    const deadline = Date.now() + 30000
    while (!ready && Date.now() < deadline && child.exitCode === null) {
      await sleep(50)
      try { ready = JSON.parse(await fs.readFile(path.join(project.directory, "ready.json"), "utf8")) } catch {}
    }
    assert.ok(ready, output)
    assert.equal(ready.adapters, 7)
    assert.equal(ready.redis, "fixture")
    assert.ok(ready.paths.includes("GSUIDCore"))
    const base = `http://127.0.0.1:${ready.port}`
    const headers = { Authorization: "fixture-only" }
    const denied = await fetch(`${base}/status`, { redirect: "manual" })
    assert.equal(denied.status, 302)
    assert.equal((await fetch(`${base}/status`, { headers })).status, 200)
    assert.equal(await (await fetch(base + ready.file)).text(), "fixture-only")
    ws = new WebSocket(`ws://127.0.0.1:${ready.port}/GSUIDCore`, { headers })
    await once(ws, "open", { signal: AbortSignal.timeout(5000) })
    const replied = once(ws, "message", { signal: AbortSignal.timeout(5000) })
    ws.send(JSON.stringify({ bot_id: "test", bot_self_id: "mock-account", user_id: "guest", user_type: "direct", msg_id: "msg-1", content: [{ type: "text", data: "#fixture-ping" }] }))
    const [raw] = await replied
    const answer = JSON.parse(String(raw))
    assert.equal(answer.target_id, "guest")
    assert.equal(answer.content[0].data, "fixture-pong")
    ws.close()
    await once(ws, "close", { signal: AbortSignal.timeout(5000) })
    await fetch(`${base}/exit`, { headers, signal: AbortSignal.timeout(8000) }).catch(() => {})
    const [code] = await Promise.race([stopped, sleep(10000, ["exit timeout"], { ref: false })])
    assert.equal(code, 1, output)
    assert.equal(await fs.readFile(path.join(project.directory, "clean-exit.txt"), "utf8"), "drained")
    assert.ok(mock.commands.some(([name]) => name === "INCRBY"))
  } finally {
    ws?.terminate()
    if (child && child.exitCode === null && child.signalCode === null) { const closed = once(child, "close"); child.kill(); await closed }
    await mock.close()
  }
})
