import type { FrameworkEvent, PluginEvent } from "../types/events.ts";
import type { ID, MaybePromise, ReplyOptions, Sendable } from "../types/core.ts";
import type { PluginCleanupEntry, PluginExtensions, PluginOptions, PluginRule, PluginTask } from "../types/plugins.ts";
declare const SymbolTimeout: unique symbol;
declare const SymbolResolve: unique symbol;
export type PluginContext = FrameworkEvent & {
    [SymbolTimeout]?: NodeJS.Timeout | undefined;
    [SymbolResolve]?: ((event: FrameworkEvent | false) => void) | undefined;
};
/** 显式登记的初始化资源回收配置，仅供插件加载器识别。 */
export declare const PluginCleanup: unique symbol;
interface plugin<Event extends FrameworkEvent = PluginEvent> extends PluginExtensions {
}
declare class plugin<Event extends FrameworkEvent = PluginEvent> {
    name: string;
    dsc: string;
    event: string;
    priority: number;
    task: PluginTask | PluginTask[];
    rule: PluginRule[];
    handler: PluginOptions["handler"];
    namespace: string | undefined;
    e: Event;
    user_id: ID | undefined;
    group_id: ID | null | undefined;
    self_id: ID | undefined;
    [PluginCleanup]: PluginCleanupEntry[] | undefined;
    /**
     * @param name 插件名称
     * @param dsc 插件描述
     * @param handler handler配置
     * @param handler.key handler支持的事件key
     * @param handler.fn handler的处理func
     * @param namespace namespace，设置handler时建议设置
     * @param event 执行事件，默认message
     * @param priority 优先级，数字越小优先级越高
     * @param rule
     * @param rule.reg 命令正则
     * @param rule.fnc 命令执行方法
     * @param rule.event 执行事件，默认message
     * @param rule.log  false时不显示执行日志
     * @param rule.permission 权限 master,owner,admin,all
     * @param task
     * @param task.name 定时任务名称
     * @param task.cron 定时任务cron表达式
     * @param task.fnc 定时任务方法名
     * @param task.log  false时不显示执行日志
     */
    constructor({ name, dsc, handler, namespace, event, priority, task, rule, }: PluginOptions);
    /**
     * @param msg 发送的消息
     * @param quote 是否引用回复
     * @param data.recallMsg 群聊是否撤回消息，0-120秒，0不撤回
     * @param data.at 是否at用户
     */
    reply(msg?: Sendable, quote?: boolean, data?: ReplyOptions): MaybePromise<import("../types/core.ts").SendResult>;
    /**
     * 在 init 中登记资源回收，热更新失败时可恢复已停止的资源。
     * 初始化完成后，加载器仅管理此处显式登记的资源。
     * @param {function(): (void|Promise<void>)} dispose 卸载时停止资源并等待正在执行的操作结束
     * @param {function(): (void|Promise<void>)} [restore] 热更新失败时恢复资源
     */
    addCleanup(dispose: () => MaybePromise<unknown>, restore?: () => MaybePromise<unknown>): void;
    conKey(isGroup?: boolean): string;
    /**
     * @param type 执行方法
     * @param isGroup 是否群聊
     * @param time 操作时间
     * @param timeout 操作超时回复
     */
    setContext(type: string, isGroup?: boolean, time?: number, timeout?: Sendable): Event & FrameworkEvent & {
        [SymbolTimeout]?: NodeJS.Timeout | undefined;
        [SymbolResolve]?: ((event: FrameworkEvent | false) => void) | undefined;
    };
    getContext(type: string, isGroup?: boolean): (Event & PluginContext) | undefined;
    getContext(type?: false | undefined, isGroup?: boolean): Record<string, Event & PluginContext> | undefined;
    finish(type: string, isGroup?: boolean): void;
    awaitContext(...args: [isGroup?: boolean, time?: number, timeout?: Sendable]): Promise<false | FrameworkEvent>;
    resolveContext(context?: PluginContext): void;
    renderImg(plugin: string, tpl: string, data?: unknown, cfg?: object): Promise<unknown>;
}
export default plugin;
