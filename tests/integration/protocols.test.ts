import test from "node:test"
import assert from "node:assert/strict"
import { fixture, scenario } from "../support/project.ts"

test("Milky 与 Satori：回环 HTTP、联系人、重连身份和错误回包与原版一致", async context => {
  const original = await fixture(context, true)
  const current = await fixture(context)
  assert.deepEqual(await scenario(current.directory, "protocols.mjs"), await scenario(original.directory, "protocols.mjs"))
})
