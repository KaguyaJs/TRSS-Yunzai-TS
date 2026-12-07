import type { ID, MessageElement } from "../../lib/types/core.ts";
import type { ContactInfo, PluginEvent } from "../../lib/types/events.ts";
type MessageMap = Map<string, MessageElement[][]>;
type AddEvent = PluginEvent & {
    keyWord?: string;
    addGroupId?: ID;
    isGlobal?: boolean;
};
export declare const messageMap: Record<string, MessageMap>;
export declare class add extends plugin<AddEvent> {
    path: string;
    isGlobal: boolean | undefined;
    keyWord: string;
    constructor();
    init(): Promise<void>;
    /** 群号key */
    get grpKey(): string;
    /** #添加 */
    add(): Promise<import("../../lib/types/core.ts").SendResult>;
    /** 获取群号 */
    getGroupId(): Promise<ID | null | undefined>;
    /** 私聊管理员操作只信任目标群查询返回的权限，不修改原消息成员对象 */
    getAuthMember(): Promise<import("../../lib/types/events.ts").Member | {
        is_admin: boolean;
    } | null | undefined>;
    checkAuth(member?: Pick<ContactInfo, "is_admin"> | null | undefined): boolean;
    /** 获取添加关键词 */
    getKeyWord(): void;
    /** 过滤别名 */
    trimAlias(msg: string): string;
    /** 添加内容 */
    addContext(): Promise<import("../../lib/types/core.ts").SendResult | "continue">;
    saveJson(): Promise<void>;
    saveFile(data: MessageElement): Promise<string | undefined>;
    getKeyWordMsg(keyWord: string): MessageElement[][];
    getMessage(): Promise<import("../../lib/types/core.ts").SendResult>;
    /** 初始化已添加内容 */
    initMessageMap(): Promise<void>;
    /** 初始化全局已添加内容 */
    initGlobalMessageMap(): Promise<void>;
    delFile(msg: MessageElement[]): Promise<PromiseSettledResult<void | "" | undefined>[]>;
    del(): Promise<import("../../lib/types/core.ts").SendResult>;
    list(): Promise<import("../../lib/types/core.ts").SendResult>;
    /** 分页 */
    pagination<T>(pageNo: string | number, pageSize: number, array: T[]): T[];
}
export {};
