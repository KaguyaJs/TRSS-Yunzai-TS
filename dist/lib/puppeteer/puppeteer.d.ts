import Renderer from "../renderer/loader.ts";
import type { ScreenshotCompatibility } from "../types/renderer.ts";
/**
 * 暂时保留对手工引用puppeteer.js的兼容
 * 后期会逐步废弃
 * 只提供截图及分片截图功能
 */
declare const renderer: ReturnType<typeof Renderer.getRenderer> & ScreenshotCompatibility;
export default renderer;
