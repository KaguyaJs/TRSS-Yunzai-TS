import test from "node:test"
import { fixture, scenario } from "../support/project.ts"

test("同机冷进程：核心导入、内置插件加载、10000 次分层事件、CPU/RSS", async context => {
  const original = await fixture(context, true)
  const current = await fixture(context)
  for (let iteration = 0; iteration < 3; iteration++) {
    const cases = [["JS", original.directory], ["TS", current.directory]] as const
    for (const [name, directory] of iteration % 2 ? cases.toReversed() : cases)
      context.diagnostic(`${name} ${iteration + 1}: ${JSON.stringify(await scenario(directory, "metrics.mjs"))}`)
  }
})
