import type { PathLike } from "node:fs";
import type { BufferOptions, ID, Sendable } from "../types/core.ts";
import type { FrameworkEvent } from "../types/events.ts";
/**
 * 发送私聊消息
 * @param user_id 账号
 * @param msg 消息
 * @param bot_id 机器人账号
 */
declare function relpyPrivate(user_id: ID, msg: Sendable, bot_id?: ID): import("../types/core.ts").MaybePromise<import("../types/core.ts").SendResult>;
/**
 * 休眠函数
 * @param ms 毫秒
 */
declare function sleep<T = never>(...args: [ms: number, promise?: T | PromiseLike<T>]): Promise<symbol | T>;
/**
 * 下载保存文件
 * @param url 下载地址
 * @param file 保存路径
 * @param opts 下载参数
 */
declare function downFile(url: string, file?: string, opts?: BufferOptions): Promise<false | {
    url: string;
    file: string;
    buffer: Buffer | string;
}>;
declare function mkdirs(dirname: PathLike): boolean;
/**
 * 制作转发消息
 * @param e 消息事件
 * @param msg 消息数组
 * @param dec 转发描述
 */
declare function makeForwardMsg(e: Pick<FrameworkEvent, "friend" | "group"> | undefined, msg?: Sendable, dec?: string): unknown;
declare const _default: {
    relpyPrivate: typeof relpyPrivate;
    sleep: typeof sleep;
    downFile: typeof downFile;
    mkdirs: typeof mkdirs;
    makeForwardMsg: typeof makeForwardMsg;
};
export default _default;
