import type { ID, Sendable, MessageElement, FileInput, ForwardNode } from "./core.ts";
import type { Client, ContactInfo, FrameworkEvent } from "./events.ts";
import type { RawData } from "ws";
export type PacketBody = Record<string, unknown>;
export type WebSocketData = RawData | string;
export type DeclaredFields<T> = {
    [Key in keyof T as string extends Key ? never : number extends Key ? never : symbol extends Key ? never : Key]: T[Key];
};
export declare function parsePacket<T>(data: WebSocketData): T;
export interface AdapterContext<Account extends Client = Client> {
    bot: Account;
    self_id: ID;
    user_id?: ID | undefined;
    group_id?: ID | undefined;
    channel_id?: ID | undefined;
    guild_id?: ID | undefined;
    message_id?: ID | ID[] | undefined;
    message_seq?: ID | undefined;
    time?: number | undefined;
    seq?: number | undefined;
}
export interface WireElement<T = PacketBody> {
    type: string;
    data: T;
}
export interface WireAsset {
    file: FileInput;
    name?: string | undefined;
}
export interface WireReply<T> {
    data: T;
    retcode: number;
    msg?: string | undefined;
    message?: string | undefined;
    wording?: string | undefined;
    status?: string | undefined;
    error?: unknown;
    message_id?: ID | ID[] | undefined;
    [field: string]: unknown;
}
export type ApiPayload<Actions, Key> = Key extends keyof Actions ? Actions[Key] : unknown;
export type ForwardPayload = ForwardNode | ForwardNode[];
export type ProtocolEvent<Account extends Client> = FrameworkEvent & AdapterContext<Account>;
export type ApiContact = ContactInfo & {
    user_id: ID;
    group_id: ID;
};
export type GroupContact = ContactInfo & {
    group_id: ID;
};
export type UserContact = ContactInfo & {
    user_id: ID;
};
export type PacketMessage = Omit<FrameworkEvent, "message"> & {
    message?: MessageElement[] | undefined;
};
export type WireSend = (message: Sendable) => Promise<unknown>;
export type ButtonInput = {
    text?: string;
    clicked_text?: string;
    input?: string;
    callback?: string;
    link?: string;
    permission?: ID | ID[];
    GSUIDCore?: PacketBody;
};
