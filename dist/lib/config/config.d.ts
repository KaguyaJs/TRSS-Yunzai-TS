import type { FSWatcher as ChokidarWatcher } from "chokidar";
import type { ConfigMap, GroupConfig, OtherConfig, PackageInfo } from "../types/config.ts";
import type { ID } from "../types/core.ts";
interface Cfg extends ConfigMap {
}
/** 配置文件 */
declare class Cfg {
    config: Record<string, unknown>;
    watcher: Record<string, ChokidarWatcher>;
    _package: PackageInfo | undefined;
    constructor();
    /** 初始化配置 */
    initCfg(): void;
    /** 主人账号 */
    get masterQQ(): ID[];
    /** Bot账号:[主人帐号] */
    get master(): Record<string, string[]>;
    /** 机器人账号 */
    get uin(): string[];
    get qq(): string[];
    /** package.json */
    get package(): any;
    /** 群配置 */
    getGroup(bot_id?: ID, group_id?: ID): GroupConfig;
    /** other配置 */
    getOther(): OtherConfig;
    /**
     * @param app  功能
     * @param name 配置文件名称
     */
    getdefSet<K extends keyof ConfigMap>(name: K): ConfigMap[K] | undefined;
    getdefSet(name: string): Record<string, unknown> | undefined;
    /** 用户配置 */
    getConfig<K extends keyof ConfigMap>(name: K): ConfigMap[K] | undefined;
    getConfig(name: string): Record<string, unknown> | undefined;
    getAllCfg<K extends keyof ConfigMap>(name: K): ConfigMap[K];
    getAllCfg(name: string): Record<string, unknown>;
    /**
     * 获取配置yaml
     * @param type 默认配置-defSet，用户配置-config
     * @param name 名称
     */
    getYaml<K extends keyof ConfigMap>(type: string, name: K): ConfigMap[K] | undefined;
    getYaml(type: string, name: string): Record<string, unknown> | undefined;
    /** 监听配置文件 */
    watch(file: string, name: string, type?: string): void;
    change_bot(): Promise<void>;
}
declare const config: Cfg;
export default config;
