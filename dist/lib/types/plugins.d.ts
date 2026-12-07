import type { Job } from "node-schedule";
import type { FSWatcher } from "chokidar";
import type { FrameworkEvent } from "./events.ts";
import type { MaybePromise } from "./core.ts";
import type Plugin from "../plugins/plugin.ts";
export interface PluginRule {
    reg: string | RegExp;
    fnc: string;
    event?: string | undefined;
    log?: boolean | undefined;
    permission?: "master" | "owner" | "admin" | "all" | (string & {}) | undefined;
    [extension: string]: unknown;
}
export interface PluginTask {
    name?: string | undefined;
    cron: string;
    fnc: ((this: PluginTask) => MaybePromise<unknown>) | (string & {});
    log?: boolean | undefined;
    job?: Job | null | undefined;
    [extension: string]: unknown;
}
export interface PluginHandler {
    key: string;
    fn: string;
    priority?: number | undefined;
}
export interface PluginOptions {
    name?: string | undefined;
    dsc?: string | undefined;
    event?: string | undefined;
    priority?: number | undefined;
    task?: PluginTask | PluginTask[] | undefined;
    rule?: PluginRule[] | undefined;
    handler?: PluginHandler[] | Record<string, PluginHandler> | undefined;
    namespace?: string | undefined;
    [extension: string]: unknown;
}
export interface PluginExtensions {
}
export interface PluginCleanupEntry {
    dispose(): MaybePromise<unknown>;
    restore?: (() => MaybePromise<unknown>) | undefined;
    active: boolean;
}
export interface PluginFile {
    name: string;
    path: string;
}
export type DiscoverablePlugin = Plugin<FrameworkEvent> & {
    init?: (() => MaybePromise<unknown>) | undefined;
    accept?: ((event: FrameworkEvent) => MaybePromise<unknown>) | undefined;
};
export type PluginClass = new (event?: FrameworkEvent) => DiscoverablePlugin;
export interface PluginEntry {
    plugin: DiscoverablePlugin;
    class: PluginClass;
    key?: string | undefined;
    name?: string | undefined;
    priority?: number | undefined;
    namespace?: string | undefined;
}
export type PluginWatcher = FSWatcher & {
    changeHandler?: {
        cancel?(): void;
    } | undefined;
    unlinkHandler?: {
        cancel?(): void;
    } | undefined;
};
