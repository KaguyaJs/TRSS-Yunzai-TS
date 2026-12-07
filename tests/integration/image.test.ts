import test from "node:test"
import { fixture, scenario } from "../support/project.ts"

for (const backend of ["puppeteer", "shotium"]) {
  const enabled = backend === "puppeteer" ? process.env.TRSS_TEST_BROWSER : process.env.TRSS_TEST_SHOTIUM
  test(`本地 PNG ${backend}：模板中文路径、尺寸和关闭`, { skip: !enabled && "未显式启用本机渲染器" }, async context => {
    const project = await fixture(context, false, false)
    await scenario(project.directory, "image.mjs", backend)
  })
}
