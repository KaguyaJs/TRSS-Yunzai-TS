/// <reference path="globals.d.ts" preserve="true" />
import type { ID, MessageElement, MessageResult, Reply, SendMessage, FileInput, ForwardNode, MaybePromise } from "./core.ts";
import type { WebSocket } from "ws";
import type Runtime from "../plugins/runtime.js";
import type { NoteUserModel } from "./optional.ts";
export interface ContactInfo {
    user_id?: ID | undefined;
    group_id?: ID | undefined;
    nickname?: string | undefined;
    name?: string | undefined;
    card?: string | undefined;
    group_name?: string | undefined;
    avatar?: string | undefined;
    role?: string | undefined;
    is_admin?: boolean | undefined;
    is_owner?: boolean | undefined;
    [extension: string]: unknown;
}
export interface Friend extends ContactInfo {
    sendMsg: SendMessage;
    sendFile?: ((file: FileInput, name?: string) => unknown) | undefined;
    getMsg?: ((id: ID | ID[] | undefined) => MaybePromise<FrameworkEvent | MessageResult | undefined>) | undefined;
    recallMsg?: ((id: ID | ID[]) => unknown) | undefined;
    getInfo?: ((...args: boolean[]) => MaybePromise<ContactInfo | null | undefined>) | undefined;
    getAvatarUrl?: (() => MaybePromise<string | undefined>) | undefined;
    makeForwardMsg?: ((nodes: ForwardNode[]) => unknown) | undefined;
    sendForwardMsg?: ((nodes: ForwardNode[]) => unknown) | undefined;
}
export interface Member extends Friend {
    is_friend?: boolean | undefined;
    mute?: ((duration?: number) => unknown) | undefined;
    kick?: ((reject?: boolean) => unknown) | undefined;
}
export interface Group extends Friend {
    pickMember(id: ID): Member;
    getMemberMap?: (() => MaybePromise<Map<ID, ContactInfo>>) | undefined;
    getMemberList?: (() => unknown) | undefined;
    mute_left?: number | undefined;
    all_muted?: boolean | undefined;
    quit?: (() => unknown) | undefined;
}
export interface Adapter {
    id: string;
    name: string;
    path: string;
    load(...args: never[]): unknown;
}
export interface ClientExtensions {
}
export interface Client extends ClientExtensions {
    adapter?: Adapter | undefined;
    ws?: WebSocket | null | undefined;
    uin?: ID | undefined;
    self_id?: ID | undefined;
    nickname?: string | undefined;
    info?: ContactInfo | undefined;
    stat?: {
        start_time?: number | undefined;
        [extension: string]: unknown;
    } | undefined;
    version?: {
        id?: string | undefined;
        name?: string | undefined;
        version?: string | undefined;
        [extension: string]: unknown;
    } | undefined;
    fl: Map<ID, ContactInfo>;
    gl: Map<ID, ContactInfo>;
    gml: Map<ID, Map<ID, ContactInfo>>;
    pickFriend(id: ID): Friend;
    pickGroup(id: ID): Group;
    pickMember?(group_id: ID, user_id: ID): Member;
    recallMsg?: ((id: ID | ID[]) => unknown) | undefined;
    login?: (() => unknown) | undefined;
    logout?: (() => unknown) | undefined;
    [extension: string]: unknown;
    [extension: symbol]: unknown;
}
export interface EventExtensions {
}
export interface BotExtensions {
}
export interface BotEventMap {
    message: [event: FrameworkEvent];
    notice: [event: FrameworkEvent];
    request: [event: FrameworkEvent];
    connect: [event: FrameworkEvent];
    offline: [event: {
        self_id: ID;
    }];
    exit: [reason: string];
}
export interface FrameworkEvent extends EventExtensions {
    self_id?: ID | undefined;
    user_id?: ID | undefined;
    group_id?: ID | undefined;
    guild_id?: ID | undefined;
    channel_id?: ID | undefined;
    bot?: Client | undefined;
    friend?: Friend | undefined;
    group?: Group | undefined;
    member?: Member | undefined;
    sender?: ContactInfo | undefined;
    post_type?: string | undefined;
    message_type?: string | undefined;
    notice_type?: string | undefined;
    request_type?: string | undefined;
    sub_type?: string | undefined;
    message?: MessageElement[] | undefined;
    message_id?: ID | ID[] | undefined;
    raw_message?: string | undefined;
    msg?: string | undefined;
    group_name?: string | undefined;
    reply?: Reply | undefined;
    recall?: (() => unknown) | undefined;
    approve?: ((approve: boolean, reason?: string) => unknown) | undefined;
    getReply?: (() => MaybePromise<FrameworkEvent | MessageResult | undefined>) | undefined;
    reply_id?: ID | ID[] | undefined;
    img?: (string | undefined)[] | undefined;
    file?: MessageElement | Pick<MessageElement, "name" | "size" | "url"> | undefined;
    at?: ID | undefined;
    atBot?: boolean | undefined;
    isMaster?: boolean | undefined;
    isGroup?: boolean | undefined;
    isPrivate?: boolean | undefined;
    hasAlias?: boolean | undefined;
    only_reply_at?: boolean | undefined;
    logText?: string | undefined;
    logFnc?: string | undefined;
    game?: string | undefined;
    isSr?: boolean | undefined;
    isGs?: boolean | undefined;
    adapter_id?: string | undefined;
    adapter_name?: string | undefined;
    runtime?: Runtime | undefined;
    user?: NoteUserModel | undefined;
    [extension: string]: unknown;
    [extension: symbol]: unknown;
}
export interface PluginEvent extends FrameworkEvent {
    self_id: ID;
    user_id: ID;
    bot: Client;
    msg: string;
    raw_message: string;
    message: MessageElement[];
    reply: Reply;
}
export interface GroupMessageEvent extends PluginEvent {
    isGroup: true;
    isPrivate?: false | undefined;
    group_id: ID;
    group: Group;
    member: Member;
}
export interface PrivateMessageEvent extends PluginEvent {
    isPrivate: true;
    isGroup?: false | undefined;
    friend: Friend;
}
export type MessageEvent = GroupMessageEvent | PrivateMessageEvent;
export interface NoticeEvent extends FrameworkEvent {
    post_type: "notice";
    bot: Client;
    self_id: ID;
}
export interface RequestEvent extends FrameworkEvent {
    post_type: "request";
    bot: Client;
    self_id: ID;
    approve(approve: boolean, reason?: string): unknown;
}
export interface MetaEvent extends FrameworkEvent {
    post_type: "meta_event";
}
