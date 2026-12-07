import Renderer from "../renderer/loader.ts"
import { bind } from "../../bindings.ts"
import type { RenderData, ScreenshotCompatibility } from "../types/renderer.ts"

/**
 * 暂时保留对手工引用puppeteer.js的兼容
 * 后期会逐步废弃
 * 只提供截图及分片截图功能
 */
const renderer = Renderer.getRenderer() as ReturnType<typeof Renderer.getRenderer> & ScreenshotCompatibility
renderer.screenshot = async (name: string, data: RenderData) => {
  const img = await renderer.render(name, data)
  return img ? segment.image(img) : img
}
renderer.screenshots = async (name: string, data: RenderData) => {
  data.multiPage = true
  const imgs = (await renderer.render(name, data)) || []
  const ret = []
  for (const img of imgs as Buffer[]) ret.push(img ? segment.image(img) : img)
  return ret.length > 0 ? ret : false
}
bind.puppeteer(renderer)
export default renderer
