import test, { after } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import "../../src/host.ts"
import md5TS from "../../src/lib/modules/md5/index.ts"

const { default: md5JS } = await import("../../lib/modules/md5/index.js")
const fetchExports = await import("../../lib/modules/node-fetch/index.js")

const cwd = process.cwd()
const temporary = await fs.mkdtemp(path.join(os.tmpdir(), "trss-segment-"))
process.chdir(temporary)
after(async () => { process.chdir(cwd); await fs.rmdir(temporary) })
const { segment: js } = await import("../../lib/modules/oicq/index.js")
const { segment: ts } = await import("../../src/lib/modules/oicq/index.ts")

test("JS 和 TS 链接包保持对象身份", () => {
  assert.equal(js, ts)
  assert.equal(md5JS, md5TS)
  assert.equal(fetchExports.default, globalThis.fetch)
  assert.equal(fetchExports.Headers, globalThis.Headers)
})

test("pnpm 默认 realpath 共享对象，源码宿主加载五种链接包", async () => {
  for (const name of ["md5", "lodash", "moment", "node-fetch", "oicq"]) {
    const linked = await import(name)
    const local = await import(`../../src/lib/modules/${name}/index.ts`)
    for (const key of Object.keys(linked)) assert.equal(linked[key], local[key])
  }
})

test("消息段保持字段、顺序、undefined 与自定义覆盖语义", () => {
  assert.deepEqual(ts.image("file"), { type: "image", file: "file", name: undefined })
  assert.deepEqual(Object.keys(ts.reply(0)), ["type", "id", "text", "qq", "time", "seq"])
  assert.deepEqual(ts.button([1], [2]), { type: "button", data: [[1], [2]] })
  assert.deepEqual(ts.custom("one", { type: "two", value: 0 }), { type: "two", value: 0 })
  assert.deepEqual(ts.raw(false), { type: "raw", data: false })
  assert.deepEqual(ts.at("001"), { type: "at", qq: "001", name: undefined })
  assert.equal(md5TS(Buffer.from("abc")), "900150983cd24fb0d6963f7d28e17f72")
})
