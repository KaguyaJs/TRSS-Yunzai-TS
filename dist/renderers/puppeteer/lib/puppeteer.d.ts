import Renderer from "../../../lib/renderer/Renderer.ts";
import type { Browser, GoToOptions, LaunchOptions } from "puppeteer";
import type { RenderData, RenderResult } from "../../../lib/types/renderer.ts";
export interface PuppeteerConfig extends Omit<LaunchOptions, "headless"> {
    headless?: LaunchOptions["headless"] | "new";
    chromiumPath?: string;
    puppeteerWS?: string;
    wsEndpoint?: string;
    puppeteerTimeout?: number;
    pageGotoParams?: GoToOptions;
}
export default class Puppeteer extends Renderer {
    browser: Browser | false | void;
    lock: boolean;
    browserInitPromise: Promise<Browser | false> | null;
    shoting: string[];
    restartNum: number;
    renderNum: number;
    config: PuppeteerConfig;
    puppeteerTimeout: number;
    pageGotoParams: GoToOptions;
    constructor(config: PuppeteerConfig);
    /**
     * 初始化chromium
     */
    browserInit(): Promise<false | Browser>;
    createBrowser(): Promise<false | Browser>;
    /**
     * `chromium` 截图
     * @param name
     * @param data 模板参数
     * @param data.tplFile 模板路径，必传
     * @param data.saveId  生成html名称，未指定时使用name的最后一段
     * @param data.imgType  screenshot参数，生成图片类型：jpeg，png
     * @param data.quality  screenshot参数，图片质量 0-100，jpeg是可传，默认90
     * @param data.omitBackground  screenshot参数，隐藏默认的白色背景，背景透明。默认不透明
     * @param data.path   screenshot参数，截图保存路径。截图图片类型将从文件扩展名推断出来。如果是相对路径，则从当前路径解析。如果没有指定路径，图片将不会保存到硬盘。
     * @param data.multiPage 是否分页截图，默认false
     * @param data.multiPageHeight 分页状态下页面高度，默认4000
     * @param data.pageGotoParams 页面goto时的参数
     * @return img 不做segment包裹
     */
    screenshot(name: string, data?: RenderData): Promise<RenderResult>;
    /** 执行已取得模板路径锁的截图 */
    captureScreenshot(name: string, data: RenderData): Promise<RenderResult>;
    /** 重启 */
    restart(force?: boolean): Promise<false | Browser> | undefined;
    stop(browser: Browser): Promise<void>;
}
