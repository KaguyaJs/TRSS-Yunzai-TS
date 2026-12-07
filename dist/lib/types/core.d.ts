import type { ChildProcess, ExecOptions as NodeExecOptions, SpawnOptions } from "node:child_process";
import type { ChalkInstance } from "chalk";
import type { Logger as Log4jsLogger } from "log4js";
import type { Readable } from "node:stream";
import type { FileTypeResult as DetectedFileType } from "file-type";
import type { InspectOptions } from "node:util";
export type ID = string | number;
export type MaybePromise<T> = T | PromiseLike<T>;
export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | {
    [key: string]: JsonValue;
};
export type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "fatal" | "mark";
export type LogFunction = (...args: unknown[]) => void;
export type LoggerMethods = Record<LogLevel, LogFunction>;
export type Logger = ChalkInstance & LoggerMethods & {
    logger: LoggerMethods & {
        defaultLogger: Log4jsLogger;
        commandLogger: Log4jsLogger;
        errorLogger: Log4jsLogger;
    };
};
export type FileInput = string | Buffer | Uint8Array | Readable | URL | Buffer[];
export interface MessageElement {
    type: string;
    text?: string | undefined;
    data?: unknown;
    file?: FileInput | undefined;
    url?: string | undefined;
    name?: string | undefined;
    qq?: ID | undefined;
    id?: ID | ID[] | undefined;
    time?: number | undefined;
    seq?: number | undefined;
    fid?: ID | undefined;
    size?: number | undefined;
    [extension: string]: unknown;
}
export interface TextElement extends MessageElement {
    type: "text";
    text: string;
}
export interface AtElement extends MessageElement {
    type: "at";
    qq: ID;
}
export interface ImageElement extends MessageElement {
    type: "image";
    file?: FileInput | undefined;
}
export interface NodeElement extends MessageElement {
    type: "node";
    data: ForwardNode[];
}
export interface RawElement<T = unknown> extends MessageElement {
    type: "raw";
    data: T;
}
export interface SegmentExtensions {
}
export type CustomSegment<Tag extends string, Data extends object> = Omit<{
    type: Tag;
}, keyof Data> & Data;
export type Sendable = MessageElement | string | number | boolean | bigint | null | undefined | Sendable[];
export interface ForwardNode {
    message: Sendable;
    nickname?: string | undefined;
    user_id?: ID | undefined;
    time?: number | undefined;
    [extension: string]: unknown;
}
export interface MessageResult {
    message_id?: ID | ID[] | undefined;
    error?: unknown;
    data?: unknown;
    [extension: string]: unknown;
}
export type SendResult = MessageResult | MessageResult[] | boolean | void;
export type SendMessage = (message: Sendable, ...options: unknown[]) => MaybePromise<SendResult>;
export interface ReplyOptions {
    at?: boolean | ID | undefined;
    recallMsg?: number | undefined;
    [extension: string]: unknown;
}
export type Reply = (message?: Sendable, quote?: boolean, options?: ReplyOptions) => MaybePromise<SendResult>;
export interface BufferOptions extends RequestInit {
    http?: boolean | undefined;
    file?: boolean | undefined;
    size?: number | undefined;
}
export interface FileDescriptor {
    name?: string | number | undefined;
    url?: string | number | undefined;
    buffer?: Buffer | string | undefined;
    type?: Partial<DetectedFileType> | undefined;
    md5?: string | undefined;
    times?: number | undefined;
    path?: string | undefined;
}
export interface FileTypeInput {
    file: FileInput;
    name?: string | number | undefined;
}
export interface DownloadResult {
    url: FileInput;
    file: string;
    buffer: Buffer | string;
}
export interface ExecOptions extends Omit<NodeExecOptions, "encoding"> {
    encoding?: BufferEncoding | "buffer" | null | undefined;
    quiet?: boolean | undefined;
}
export interface ExecResult {
    error: Error | null;
    stdout: string;
    stderr: string;
    raw: {
        stdout: Buffer | string;
        stderr: Buffer | string;
    };
}
export interface CmdStartOptions extends SpawnOptions {
    quiet?: boolean | undefined;
}
export type RedisProcess = ChildProcess & {
    exit?: boolean | undefined;
};
export interface LogObjectOptions extends InspectOptions {
    length?: number | undefined;
}
