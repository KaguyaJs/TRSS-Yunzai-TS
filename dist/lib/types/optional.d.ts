import type { FrameworkEvent } from "./events.ts";
import type { MaybePromise, ID } from "./core.ts";
export interface MiaoCommon {
    render(plugin: string, template: string, data: unknown, config: object): MaybePromise<unknown>;
    render(template: string, data: object, config: object): MaybePromise<unknown>;
}
export interface MiaoVersion {
    yunzai?: string | undefined;
    readLogFile(name: string): {
        changelogs: unknown;
        currentVersion: string;
    };
}
export interface MiaoApp {
    init(options: {
        id: string;
        name: string;
        desc: string;
    }): {
        reg(rules: Record<string, {
            rule: RegExp;
            desc: string;
            fn(event: FrameworkEvent): MaybePromise<unknown>;
        }>): void;
        v3App(): object;
    };
}
export interface MiaoModule {
    Common?: MiaoCommon;
    Version?: MiaoVersion;
    App?: MiaoApp;
}
export interface NoteUserModel {
    uid?: ID | undefined;
    hasCk?: boolean | undefined;
    getUid(game?: string): ID | undefined;
    getUidList(game?: string): unknown;
    getMysUser(game?: string): unknown;
    getCkUidList(game?: string): unknown;
    getUidData(uid?: ID, game?: string): unknown;
    [extension: string]: unknown;
}
export interface MysInfoModel {
    uid?: ID | undefined;
    ckInfo?: {
        ck?: string | undefined;
    } | undefined;
    [extension: string]: unknown;
}
export interface MysInfoClass {
    init(event: FrameworkEvent, target: "detail" | "roleIndex"): MaybePromise<MysInfoModel | false>;
    getUid(event: FrameworkEvent): MaybePromise<ID | false | undefined>;
    initCache(): MaybePromise<unknown>;
}
export type MysApiOptions = {
    game?: string | undefined;
    [extension: string]: unknown;
};
export type MysApiClass = new (uid: ID, ck: string, options?: MysApiOptions) => object;
