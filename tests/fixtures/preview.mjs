import assert from "node:assert/strict"
import fs from "node:fs/promises"
import path from "node:path"
import net from "node:net"
import { pathToFileURL } from "node:url"
import { once } from "node:events"

let server
const listen = net.Server.prototype.listen
net.Server.prototype.listen = function (port, ...args) {
  assert.equal(port, 8000)
  server = this
  return listen.call(this, 0, "127.0.0.1", ...args)
}
try {
  await fs.mkdir("temp/ViewData/test", { recursive: true })
  await fs.mkdir("resources/foo/bar", { recursive: true })
  await fs.writeFile("resources/foo/bar/bar.html", "<strong>{{message}}</strong>")
  await fs.writeFile("temp/ViewData/test/foo_bar.json", JSON.stringify({ message: "预览成功" }))
  await import(pathToFileURL(path.resolve("lib/tools/web.js")))
  await import(pathToFileURL(path.resolve("src/lib/tools/web.ts")))
  if (!server.listening) await once(server, "listening")
  const base = `http://127.0.0.1:${server.address().port}`
  assert.match(await (await fetch(base)).text(), /test_foo_bar/)
  const result = await fetch(`${base}/test_foo_bar`)
  assert.equal(result.status, 200)
  assert.equal(await result.text(), "<strong>预览成功</strong>")
  console.log("FIXTURE_RESULT=true")
} finally {
  net.Server.prototype.listen = listen
  server?.closeAllConnections()
  server?.close()
}
