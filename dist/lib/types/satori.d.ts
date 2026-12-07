import type { ID, MessageElement, MessageResult, Sendable } from "./core.ts";
import type { Client, ContactInfo, FrameworkEvent } from "./events.ts";
import type { PacketBody } from "./protocol.ts";
export interface SatoriLogin {
    user?: {
        id: string;
    };
    platform?: string;
    status?: number;
}
export interface SatoriEvent {
    login?: SatoriLogin;
    sn?: number;
    timestamp?: number;
    type?: string;
    user?: {
        id: string;
        name?: string;
        nick?: string;
    };
    member?: {
        nick?: string;
        roles?: {
            name: string;
        }[];
    };
    channel?: {
        id: string;
        name?: string;
        type: number;
    };
    guild?: {
        id: string;
        name?: string;
    };
    message?: {
        id: string;
        content?: string;
    };
}
export type SatoriPacket = {
    op: 0;
    body?: SatoriEvent;
} | {
    op: 4;
    body?: {
        logins?: SatoriLogin[];
    };
} | {
    op: 2 | 5;
};
export interface SatoriActions {
    "message.create": (MessageResult & {
        id: string;
    })[];
    "user.channel.create": {
        id: string;
    };
    [method: string]: unknown;
}
export interface SatoriClient extends Client {
    self_id: string;
    platform: string;
    status?: number | undefined;
    sendApi<Key extends string>(method: Key, params?: PacketBody): Promise<SatoriActions[Key]>;
    sendFriendMsg(input: SatoriOutgoing): Promise<SatoriActions["message.create"] | undefined>;
    sendGroupMsg: SatoriClient["sendFriendMsg"];
    sendGuildMsg: SatoriClient["sendFriendMsg"];
    recallMsg(channel: ID | ID[], message?: ID | ID[]): Promise<unknown>;
}
export type SatoriContext = {
    bot: SatoriClient;
    channel_id?: ID | undefined;
    self_id?: ID | undefined;
    user_id?: ID | undefined;
    group_id?: ID | undefined;
    guild_id?: ID | undefined;
};
type SatoriOutgoing = Omit<SatoriContext, "bot"> & {
    message: Sendable;
};
export interface SatoriMessage extends FrameworkEvent {
    sender: ContactInfo;
    raw_message: string;
}
export type SatoriElement = MessageElement & {
    data: PacketBody;
};
export {};
