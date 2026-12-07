import type { FSWatcher } from "chokidar";
import type { MaybePromise } from "../types/core.ts";
interface ConfigOptions {
    watch?: boolean | undefined;
    replacer?: ((text: string) => MaybePromise<string>) | undefined;
}
interface PluginConfig<T extends object> {
    config: T;
    configSave(): Promise<void>;
    configFile: string;
    watcher?: FSWatcher | undefined;
}
/**
 * 监听配置文件变化
 * @this {object} config 配置对象
 * @this {string} configFile 配置文件路径
 */
export declare function watcher(this: Pick<PluginConfig<object>, "config" | "configFile">): Promise<void>;
/**
 * 创建配置文件
 * @param {string} name 配置文件名
 * @param {object} config 配置文件默认值
 * @param {object} keep 保持不变的配置
 * @param {object} opts 配置选项
 * @param {boolean} opts.watch 是否监听配置文件变化
 * @param {function} opts.replacer 配置文本替换函数
 * @returns {Promise<{config: object, configSave: function}>}
 */
export default function makeConfig<T extends object = Record<string, unknown>>(name: string, config?: T, keep?: Partial<T>, opts?: ConfigOptions): Promise<PluginConfig<T>>;
export {};
