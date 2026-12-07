import Handler from "./handler.ts";
import type { FrameworkEvent } from "../types/events.ts";
import type { ID, MaybePromise } from "../types/core.ts";
import type { MysApiOptions, MysInfoClass, MysInfoModel, NoteUserModel } from "../types/optional.ts";
import type { RenderData } from "../types/renderer.ts";
interface RuntimeRenderData extends RenderData {
    _htmlPath: string;
    _plugin: string;
}
interface RuntimeRenderOptions {
    retType?: "msgId" | "base64" | undefined;
    recallMsg?: number | undefined;
    beforeRender?: ((input: {
        data: RuntimeRenderData;
    }) => RuntimeRenderData | void | false) | undefined;
}
type NoteUserClass = {
    create(e: FrameworkEvent): MaybePromise<NoteUserModel | false | undefined>;
};
/**
 * 常用的处理方法
 */
export default class Runtime {
    e: FrameworkEvent;
    _mysInfo: Record<string, MysInfoModel | false>;
    handler: Pick<typeof Handler, "has" | "call" | "callAll">;
    constructor(e: FrameworkEvent);
    get uid(): ID | undefined;
    get hasCk(): boolean | undefined;
    get user(): NoteUserModel | undefined;
    get cfg(): {
        config: Record<string, unknown>;
        watcher: Record<string, import("chokidar").FSWatcher>;
        _package: import("../types/config.ts").PackageInfo | undefined;
        initCfg(): void;
        get masterQQ(): ID[];
        get master(): Record<string, string[]>;
        get uin(): string[];
        get qq(): string[];
        get package(): any;
        getGroup(bot_id?: ID, group_id?: ID): import("../types/config.ts").GroupConfig;
        getOther(): import("../types/config.ts").OtherConfig;
        getdefSet<K extends keyof import("../types/config.ts").ConfigMap>(name: K): import("../types/config.ts").ConfigMap[K] | undefined;
        getdefSet(name: string): Record<string, unknown> | undefined;
        getConfig<K extends keyof import("../types/config.ts").ConfigMap>(name: K): import("../types/config.ts").ConfigMap[K] | undefined;
        getConfig(name: string): Record<string, unknown> | undefined;
        getAllCfg<K extends keyof import("../types/config.ts").ConfigMap>(name: K): import("../types/config.ts").ConfigMap[K];
        getAllCfg(name: string): Record<string, unknown>;
        getYaml<K extends keyof import("../types/config.ts").ConfigMap>(type: string, name: K): import("../types/config.ts").ConfigMap[K] | undefined;
        getYaml(type: string, name: string): Record<string, unknown> | undefined;
        watch(file: string, name: string, type?: string): void;
        change_bot(): Promise<void>;
        bot: import("../types/config.ts").BotConfig;
        group: Record<string, Partial<import("../types/config.ts").GroupConfig>> & {
            default: import("../types/config.ts").GroupConfig;
        };
        other: import("../types/config.ts").OtherConfig;
        server: import("../types/config.ts").ServerConfig;
        redis: import("../types/config.ts").RedisConfig;
        milky: import("../types/config.ts").MilkyConfig;
        satori: import("../types/config.ts").SatoriConfig;
        renderer: {
            name?: string | null | undefined;
        };
        db: {
            dialect: string;
            storage: string;
            logging: boolean;
            [extension: string]: unknown;
        };
    };
    get gsCfg(): unknown;
    get common(): {
        relpyPrivate: (user_id: ID, msg: import("../types/core.ts").Sendable, bot_id?: ID) => MaybePromise<import("../types/core.ts").SendResult>;
        sleep: <T = never>(ms: number, promise?: T | PromiseLike<T> | undefined) => Promise<symbol | T>;
        downFile: (url: string, file?: string, opts?: import("../types/core.ts").BufferOptions) => Promise<false | {
            url: string;
            file: string;
            buffer: Buffer | string;
        }>;
        mkdirs: (dirname: import("fs").PathLike) => boolean;
        makeForwardMsg: (e: Pick<FrameworkEvent, "friend" | "group"> | undefined, msg?: import("../types/core.ts").Sendable, dec?: string) => unknown;
    };
    get puppeteer(): ({
        renderers: Map<string, import("../renderer/Renderer.ts").default>;
        dir: string;
        watcher: Record<string, unknown>;
        script_renderers: import("../renderer/Renderer.ts").default[];
        noscript_renderers: import("../renderer/Renderer.ts").default[];
        load(): Promise<void>;
        getRenderer(name?: string | null | undefined): /*elided*/ any | import("../renderer/Renderer.ts").default;
        render(name: string, data: RenderData): Promise<false | Buffer<ArrayBufferLike> | Buffer<ArrayBufferLike>[] | undefined>;
    } | import("../renderer/Renderer.ts").default) & import("../types/renderer.ts").ScreenshotCompatibility;
    get MysInfo(): MysInfoClass | undefined;
    get NoteUser(): NoteUserClass | undefined;
    get MysUser(): unknown;
    initUser(): Promise<void>;
    /**
     * 获取MysInfo实例
     *
     * @param targetType all: 所有用户均可， cookie：查询用户必须具备Cookie
     * @returns {Promise<boolean|MysInfo>}
     */
    getMysInfo(targetType?: string): Promise<false | MysInfoModel>;
    getUid(): Promise<false | ID | undefined>;
    /**
     * 获取MysApi实例
     *
     * @param targetType all: 所有用户均可， cookie：查询用户必须具备Cookie
     * @param option MysApi option
     * @param isSr 是否为星穹铁道
     * @returns {Promise<boolean|MysApi>}
     */
    getMysApi(targetType?: string, option?: MysApiOptions, isSr?: boolean): Promise<false | object>;
    /**
     * 生成MysApi实例
     * @param uid
     * @param ck
     * @param option
     * @param isSr 是否为星穹铁道
     * @returns {MysApi}
     */
    createMysApi(uid: ID, ck: string, option?: MysApiOptions, isSr?: boolean): object;
    /**
     *
     * @param plugin plugin key
     * @param path html文件路径，相对于plugin resources目录
     * @param data 渲染数据
     * @param cfg 渲染配置
     * @param cfg.retType 返回值类型
     * * default/空：自动发送图片，返回true
     * * msgId：自动发送图片，返回msg id
     * * base64: 不自动发送图像，返回图像base64数据
     * @param cfg.beforeRender({data}) 可改写渲染的data数据
     * @returns {Promise<boolean>}
     */
    render(plugin: string, path: string, data?: RenderData, cfg?: RuntimeRenderOptions): Promise<import("../types/core.ts").SendResult | {
        type: "image";
        file: import("../types/core.ts").FileInput;
        name: string | undefined;
    }>;
    static init(e: FrameworkEvent): Promise<Runtime>;
}
export {};
