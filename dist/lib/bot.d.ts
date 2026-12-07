import { EventEmitter } from "events";
import util from "./util.ts";
import express from "express";
import http from "node:http";
import type { IncomingMessage } from "node:http";
import type { Server as HttpsServer } from "node:https";
import type { Duplex } from "node:stream";
import type { Request, Response, NextFunction } from "express";
import type { WebSocket } from "ws";
import type { ID, FileDescriptor, FileInput, ForwardNode, NodeElement, Sendable, SendMessage, MaybePromise } from "./types/core.ts";
import type { Adapter, BotEventMap, BotExtensions, Client, ContactInfo, FrameworkEvent, Group } from "./types/events.ts";
type Accounts = Record<string, Client>;
interface TypedSubscriptions {
    on<Key extends keyof BotEventMap>(name: Key, listener: (...args: BotEventMap[Key]) => void): BotManager;
    once<Key extends keyof BotEventMap>(name: Key, listener: (...args: BotEventMap[Key]) => void): BotManager;
}
export type BotManager = TypedSubscriptions & Yunzai & typeof util & BotExtensions & Accounts;
export type BotSocket = WebSocket & {
    sendMsg(message: unknown): void;
};
type ConnectionRequest = IncomingMessage & {
    rid?: string;
    sid?: string;
    query?: Record<string, unknown> | undefined;
};
type AuthRequest = ConnectionRequest & Partial<Pick<Request, "ip" | "protocol" | "hostname" | "originalUrl" | "app" | "next" | "res">>;
type WsHandler = (connection: BotSocket, req: ConnectionRequest, socket: Duplex, head: Buffer) => unknown;
type ServedFile = FileDescriptor & {
    name: string;
    buffer: Buffer;
};
type UinArray = ID[] & {
    now?: ID | undefined;
    toJSON(): ID;
    toString(raw?: boolean, ...args: unknown[]): string;
};
declare global {
    namespace Express {
        interface Application {
            skip_auth?: string[];
            quiet?: string[];
        }
        interface Request {
            rid?: string;
            sid?: string;
        }
    }
}
export default class Yunzai extends EventEmitter {
    httpsServer: HttpsServer | undefined;
    url: string;
    server_listen_time: number | undefined;
    stat: {
        start_time: number;
        online: number;
    };
    bot: this;
    bots: Accounts;
    uin: UinArray;
    adapter: Adapter[];
    express: ReturnType<typeof express>;
    server: http.Server<typeof http.IncomingMessage, typeof http.ServerResponse>;
    wss: import("ws").Server<typeof WebSocket, typeof http.IncomingMessage>;
    wsf: Record<string, WsHandler[]>;
    fs: Record<string, ServedFile | undefined>;
    fileTimers: Map<string, NodeJS.Timeout>;
    constructor();
    serverAuth(req: AuthRequest): this | false | void;
    serverStatus(req: Request): void;
    serverHandle(req: Request): void;
    serverExit(req: Request): Promise<void>;
    wsConnect(req: ConnectionRequest, socket: Duplex, head: Buffer): this | Duplex | void;
    serverEADDRINUSE(err: unknown, https?: boolean): Promise<void>;
    serverError(err: unknown, req: Request, res: Response, next: NextFunction): express.Response<any, Record<string, any>>;
    serverLoad(https?: boolean): Promise<void>;
    httpsLoad(): Promise<void>;
    run(): Promise<void>;
    fileToUrl(file: FileInput | FileDescriptor, opts?: {
        name?: ID;
        time?: number | false;
        times?: number | false | null;
    }): Promise<string | URL | undefined>;
    setFileTimeout(name: string, file: ServedFile, time: number | false): void;
    expireFile(name: string, file: ServedFile): void;
    cleanupBotConnection(ws: WebSocket): void;
    fileSend(req: Request): void;
    prepareEvent(data: FrameworkEvent): void;
    em(name?: string, data?: FrameworkEvent): void;
    getFriendArray(): {
        bot_id: ID;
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
    }[];
    getFriendList(): ID[];
    getFriendMap(): Map<ID, ContactInfo & {
        bot_id: ID;
    }>;
    get fl(): Map<ID, ContactInfo & {
        bot_id: ID;
    }>;
    getGroupArray(): {
        bot_id: ID;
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
    }[];
    getGroupList(): ID[];
    getGroupMap(): Map<ID, ContactInfo & {
        bot_id: ID;
    }>;
    get gl(): Map<ID, ContactInfo & {
        bot_id: ID;
    }>;
    get gml(): Map<ID, Map<ID, ContactInfo> & {
        bot_id: ID;
    }>;
    pickFriend(user_id: ID, strict?: false): ReturnType<Client["pickFriend"]>;
    pickFriend(user_id: ID, strict: boolean): ReturnType<Client["pickFriend"]> | false;
    get pickUser(): {
        (user_id: ID, strict?: false): ReturnType<Client["pickFriend"]>;
        (user_id: ID, strict: boolean): ReturnType<Client["pickFriend"]> | false;
    };
    pickGroup(group_id: ID, strict?: false): Group;
    pickGroup(group_id: ID, strict: boolean): Group | false;
    pickMember(group_id: ID, user_id: ID): import("./types/events.ts").Member;
    sendFriendMsg(bot_id: ID | undefined, user_id: Sendable, ...args: [] | Parameters<SendMessage>): ReturnType<SendMessage>;
    sendGroupMsg(bot_id: ID | undefined, group_id: Sendable, ...args: [] | Parameters<SendMessage>): ReturnType<SendMessage>;
    getTextMsg(fnc?: ((data: FrameworkEvent) => unknown) | Pick<FrameworkEvent, "self_id" | "user_id">): Promise<string>;
    getMasterMsg(): Promise<string>;
    sendMasterMsg(msg: Sendable, bot_array?: ID | ID[], sleep?: number): Promise<Record<string, Record<string, MaybePromise<import("./types/core.ts").SendResult>>>>;
    makeForwardMsg(msg: ForwardNode[]): NodeElement;
    makeForwardArray(msg?: Sendable, node?: Omit<ForwardNode, "message">): NodeElement;
    sendForwardMsg<Result>(send: (message: Sendable) => MaybePromise<Result>, msg: ForwardNode | ForwardNode[]): Promise<Awaited<Result>[]>;
    redisExit(): Promise<boolean>;
    /**
     * 进程退出清理
     *
     * 等待 Bot 的 exit 事件监听执行完毕，监听可以异步，超时后不再等待
     * @example Bot.once("exit", async reason => await browser.close())
     * @param reason 退出原因 exit | restart
     * @param ms 最长等待时间
     */
    exitEvent(reason?: string, ms?: number): Promise<void>;
    exit(code?: number): Promise<import("./types/core.ts").ExecResult>;
    restart(): Promise<never>;
}
export {};
