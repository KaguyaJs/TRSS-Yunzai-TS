import type { FSWatcher } from "chokidar";
import type { Render, RenderData, RendererOptions } from "../types/renderer.ts";
import type { MaybePromise } from "../types/core.ts";
export default class Renderer {
    id: string;
    type: string;
    render: Render;
    support_script: boolean;
    dealTpl: typeof Renderer.dealTpl;
    /**
     * 渲染器
     * @param data.id 渲染器ID
     * @param data.type 渲染器类型
     * @param data.render 渲染器入口
     */
    constructor(data: RendererOptions);
    static dir: string;
    static html: Record<string, string>;
    static watcher: Record<string, FSWatcher>;
    static tplQueue: Map<string, Promise<void>>;
    /** 获取生成的 HTML 路径，未指定保存名时使用模板名称的最后一段 */
    static getTplPath(name: string, data: RenderData): string;
    /**
     * 按生成的 HTML 路径串行渲染，避免并发请求覆盖正在读取的模板
     * @param {string} name 模板名称
     * @param {object} data 模板参数
     * @param {Function} render 本次渲染操作
     * @returns {Promise<*>} 渲染结果
     */
    static withTpl<T>(name: string, data: RenderData, render: () => MaybePromise<T>): Promise<T>;
    /** 创建文件夹 */
    static createDir(dirname: string): true | undefined;
    /** 读取html模板 */
    static readTpl(tplFile: string | undefined): string | false;
    /** 模板 */
    static dealTpl(name: string, data: RenderData): string | false;
    /** 监听配置文件 */
    static watch(tplFile: string): void;
}
