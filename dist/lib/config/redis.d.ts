import { createClient } from "redis";
import type { RedisClientOptions } from "redis";
import type { RedisProcess } from "../types/core.ts";
export type RedisClient = ReturnType<typeof createClient> & {
    class: Redis;
    process?: RedisProcess | undefined;
};
type ConnectionOptions = Omit<RedisClientOptions, "username" | "password"> & {
    socket: {
        host: string;
        port: number;
    };
    username?: string | null | undefined;
    password?: string | null | undefined;
};
/**
 * 初始化全局redis客户端
 */
export default function redisInit(): Promise<false | RedisClient | undefined>;
export declare class Redis {
    opts: ConnectionOptions;
    redis: RedisClient;
    exit: boolean | undefined;
    lock: boolean | undefined;
    err: unknown;
    constructor(opts: ConnectionOptions, exit?: boolean);
    connect(force?: boolean): Promise<RedisClient | false | undefined>;
    start(): Promise<RedisClient | false>;
    onerror: (err: unknown) => Promise<false | RedisClient | undefined>;
    aarch64(): Promise<string[]>;
}
export {};
