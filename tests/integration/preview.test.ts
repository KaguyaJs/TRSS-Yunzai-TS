import test from "node:test"
import { fixture, scenario } from "../support/project.ts"

test("Web 预览旧入口：目录列表、HTML 模板及未重复监听", async context => {
  const project = await fixture(context, false, false)
  await scenario(project.directory, "preview.mjs")
})
