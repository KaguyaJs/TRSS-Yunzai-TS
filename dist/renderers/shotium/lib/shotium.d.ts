import Renderer from "../../../lib/renderer/Renderer.ts";
import type { DaemonClient, ScreenshotOptions, ScreenshotResult, ScreenshotTilesOptions, ScreenshotTilesResult, StartOptions, PageGotoParams } from "shotium";
import type { RenderData, RenderResult } from "../../../lib/types/renderer.ts";
export interface ShotiumConfigInput {
    mode?: unknown;
    viewport?: {
        width?: unknown;
        height?: unknown;
    };
    scale?: unknown;
    waitUntil?: unknown;
    timeout?: unknown;
    imgType?: unknown;
    quality?: unknown;
    multiPageHeight?: unknown;
    releaseMemoryEvery?: unknown;
    cacheDir?: unknown;
    cacheMaxBytes?: unknown;
    userAgent?: unknown;
    idleTimeoutMs?: unknown;
    logStats?: unknown;
}
type WaitUntil = NonNullable<PageGotoParams["waitUntil"]> | "auto";
type ShotiumType = NonNullable<ScreenshotOptions["type"]>;
interface ShotiumConfig {
    mode: "daemon" | "inprocess";
    viewport: {
        width: number;
        height: number;
    };
    scale: number;
    waitUntil: WaitUntil;
    timeout: number;
    imgType: ShotiumType;
    quality: number;
    multiPageHeight: number;
    releaseMemoryEvery: number;
    cacheDir: string;
    cacheMaxBytes: number;
    userAgent: string;
    idleTimeoutMs: number;
    logStats: boolean;
}
export default class Shotium extends Renderer {
    config: ShotiumConfig;
    renderNum: number;
    shoting: string[];
    client: DaemonClient | null;
    connecting: Promise<DaemonClient> | null;
    started: boolean;
    constructor(config?: ShotiumConfigInput);
    /** 引擎启动参数 */
    get startOptions(): StartOptions;
    /**
     * 进程内引擎：第一次截图时启动，之后一直常驻
     */
    startInprocess(): boolean;
    /**
     * daemon 引擎：连上已有的守护进程，没有就拉起一个；断开后下次截图时重连
     */
    connectDaemon(): Promise<DaemonClient>;
    /**
     * 交给引擎截一次
     * @param method 引擎方法名：screenshot 整张 / screenshotTiles 分片
     * @param options shotium 的 ScreenshotOptions / ScreenshotTilesOptions
     */
    shot(method: "screenshot", options: ScreenshotOptions): Promise<ScreenshotResult>;
    shot(method: "screenshotTiles", options: ScreenshotTilesOptions): Promise<ScreenshotTilesResult>;
    /**
     * 截容器：优先 #container，没有再退回 body
     * @param method 引擎方法名
     * @param options 不含 selector 的引擎参数
     */
    shotContainer(method: "screenshot", options: ScreenshotOptions): Promise<ScreenshotResult>;
    shotContainer(method: "screenshotTiles", options: ScreenshotTilesOptions): Promise<ScreenshotTilesResult>;
    /**
     * 把调用方的 pageGotoParams 归一成引擎的参数
     * @param params 调用方传入的 pageGotoParams
     */
    gotoParams(params?: RenderData["pageGotoParams"]): PageGotoParams;
    /**
     * `shotium` 截图
     * @param name 模板名（plugin/path）
     * @param data 模板参数
     * @param data.tplFile 模板路径，必传
     * @param data.saveId  生成 html 名称，为空 name 代替
     * @param data.imgType  生成图片类型：jpeg，png，webp
     * @param data.quality  图片质量 0-100，jpeg / webp 可传，默认 90
     * @param data.omitBackground  隐藏默认的白色背景，背景透明。jpeg 无 alpha 通道会忽略
     * @param data.path   截图保存路径。如果是相对路径，则从当前路径解析。不指定时不落盘
     * @param data.multiPage 是否分页截图，默认 false
     * @param data.multiPageHeight 分页状态下单张高度（css 像素），默认取配置
     * @param data.pageGotoParams 页面加载参数，waitUntil 只在配置为 auto 时生效
     * @return img 不做 segment 包裹；multiPage 时返回数组；失败返回 false
     */
    screenshot(name: string, data?: RenderData): Promise<RenderResult>;
    /**
     * 分片截图
     *
     * puppeteer 那边是「改视窗高度、滚动、重截几次」，一次 multiPage 要重新布局 N 遍；
     * 这里交给引擎的 screenshotTiles()：文档只加载、布局、光栅化一次，
     * 引擎在光栅化的过程中按行切开、逐片编码，同一时刻只存在一片的位图。
     * 每一片都是同一次布局的结果，不会出现分片之间对不上的情况。
     *
     * 片数是 ceil(高度 / 单片高度)，最后一片是余数；
     * puppeteer 那边用的是 round，最后一片不足半页时会并进上一页，这里不并。
     *
     * @param name 模板名
     * @param options 引擎参数
     * @param pageHeight 单张高度（css 像素）
     */
    screenshotPages(name: string, options: ScreenshotOptions, pageHeight: number): Promise<Buffer<ArrayBufferLike>[]>;
    /** 每 releaseMemoryEvery 张把引擎能重建的内存还给系统，对应 puppeteer 的定期重启 */
    releaseMemory(): void;
    /** 计算图片大小 */
    kb(buf: Buffer): string;
    /** 引擎侧统计 */
    stats(result: ScreenshotResult | ScreenshotTilesResult): string;
    /** 关闭引擎 */
    stop(): Promise<void>;
}
export {};
