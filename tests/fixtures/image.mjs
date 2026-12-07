import fs from "node:fs/promises"
import assert from "node:assert/strict"
import path from "node:path"
import { pathToFileURL } from "node:url"

const load = file => import(pathToFileURL(path.resolve(file)).href)
try {
  const { default: Yunzai } = await load("lib/bot.js")
  globalThis.Bot = new Yunzai()
  const name = process.argv[2]
  const { default: factory } = await load(`renderers/${name}/index.js`)
  const renderer = factory(name === "puppeteer" ? {
    chromiumPath: process.env.TRSS_TEST_BROWSER,
    userDataDir: path.resolve("profile"), headless: true, args: ["--disable-background-networking", "--disable-component-update", "--no-first-run"],
    pageGotoParams: { waitUntil: "load", timeout: 10000 },
  } : { cacheDir: "off", mode: "inprocess" })
  try {
    await fs.writeFile("图 #.html", '<div id="container" style="width:96px;height:48px;background:#137443">{{word}}</div>')
    const image = await renderer.screenshot("图 #", { tplFile: "图 #.html", word: "test", imgType: "png" })
    assert.ok(Buffer.isBuffer(image), `未取得 ${name} 截图`)
    assert.equal(image.subarray(0, 8).toString("hex"), "89504e470d0a1a0a")
    const dimensions = [image.readUInt32BE(16), image.readUInt32BE(20)]
    assert.deepEqual(dimensions, [96, 48])
    console.log(`FIXTURE_RESULT=${JSON.stringify(dimensions)}`)
  } finally {
    if (name === "puppeteer" && renderer.browser) await renderer.browser.close()
    if (name === "shotium") await renderer.stop()
  }
  process.exit(0)
} catch (error) { console.error(error); process.exit(1) }
