import type { GroupConfig } from "../types/config.ts";
import type { FrameworkEvent } from "../types/events.ts";
import type { Sendable } from "../types/core.ts";
import type { DiscoverablePlugin, PluginEntry, PluginFile, PluginRule, PluginTask, PluginWatcher } from "../types/plugins.ts";
type PackageError = {
    error: Error;
    file: PluginFile;
};
type EventMatcher = {
    event?: string | undefined;
};
/**
 * 加载插件
 */
declare class PluginsLoader {
    #private;
    pluginCount: number;
    priority: PluginEntry[];
    handler: {};
    task: PluginTask[];
    dir: string;
    /** 命令冷却cd */
    groupCD: Record<string, boolean>;
    singleCD: Record<string, boolean>;
    /** 插件监听 */
    watcher: Record<string, PluginWatcher>;
    taskMap: Map<string, Set<PluginTask>>;
    initializerMap: Map<string, Set<DiscoverablePlugin>>;
    pluginOperations: Map<string, Promise<unknown>>;
    pluginCountMap: Map<string, number>;
    eventCache: WeakMap<EventMatcher, {
        source: string;
        event: string[];
    }>;
    eventMap: Record<string, string[]>;
    msgThrottle: Record<string, boolean>;
    /** 星铁命令前缀 */
    srReg: RegExp;
    /** 绝区零前缀 */
    zzzReg: RegExp;
    getPlugins(): Promise<PluginFile[]>;
    /**
     * 监听事件加载
     * @param isRefresh 是否刷新
     */
    load(isRefresh?: boolean): Promise<void>;
    load_time: Record<string, number>;
    importPlugin(file: PluginFile, packageErr?: PackageError[]): Promise<boolean>;
    loadPlugin(file: PluginFile, candidate: unknown): Promise<void>;
    registerHandlers(plugin: DiscoverablePlugin, namespace?: string | undefined): void;
    packageTips(packageErr: PackageError[]): void;
    /**
     * 处理事件
     *
     * 参数文档 https://git.trss.me/Yunzai/tree/docs
     * @param e 事件
     */
    deal(e: FrameworkEvent): Promise<void>;
    /** 过滤事件 */
    filtEvent(e: FrameworkEvent, v: EventMatcher): boolean;
    /** 判断权限 */
    filtPermission(e: FrameworkEvent, v: PluginRule): boolean;
    dealText(text?: string): string;
    /**
     * 处理事件，加入自定义字段
     * @param e.msg 文本消息，多行会自动拼接
     * @param e.img 图片消息数组
     * @param e.atBot 是否at机器人
     * @param e.at 是否at，多个at 以最后的为准
     * @param e.file 接受到的文件
     * @param e.isPrivate 是否私聊
     * @param e.isGroup 是否群聊
     * @param e.isMaster 是否管理员
     * @param e.logText 日志用户字符串
     * @param e.logFnc  日志方法字符串
     */
    dealEvent(e: FrameworkEvent, groupCfg?: GroupConfig): void;
    /** 处理回复,捕获发送失败异常 */
    reply(e: FrameworkEvent): void;
    count(e: FrameworkEvent, type: string, msg: Sendable): Promise<void>;
    saveCount(e: FrameworkEvent, type: string): Promise<void>;
    saveCounts(e: FrameworkEvent, count: Map<string, number>): Promise<void>;
    /** 收集定时任务 */
    collectTask(task: PluginTask | PluginTask[], name: string, key?: string): void;
    startTask(name: string, i: PluginTask): Promise<void>;
    /** 创建定时任务 */
    createTask(): void;
    /** 检查命令冷却cd */
    checkLimit(e: FrameworkEvent, config?: GroupConfig): boolean;
    /** 设置冷却cd */
    setLimit(e: FrameworkEvent, config?: GroupConfig): void;
    /** 是否只关注主动at */
    onlyReplyAt(e: FrameworkEvent, groupCfg?: GroupConfig): boolean;
    /** 判断黑白名单 */
    checkBlack(e: FrameworkEvent): boolean;
    /** 判断是否启用功能 */
    checkDisable(p: DiscoverablePlugin, groupCfg?: GroupConfig): boolean;
    disposeInitializers(initializers?: Iterable<DiscoverablePlugin>): Promise<void>;
    restoreInitializers(initializers?: Iterable<DiscoverablePlugin>): Promise<void>;
    withPluginOperation<T>(key: string, callback: () => T): T | Promise<Awaited<T>>;
    unloadPlugin(key: string, closeWatcher?: boolean): Promise<void>;
    changePlugin(key: string): Promise<void>;
    /** 监听热更新 */
    watch(dirName: string, appName: string, key?: string): void;
    /** 监听文件夹更新 */
    addPluginFile(dirName: string, filename: string): Promise<void>;
    watchDir(dirName: string): void;
}
declare const loader: PluginsLoader;
export default loader;
