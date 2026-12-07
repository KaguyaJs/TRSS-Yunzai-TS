/// <reference path="../../lib/types/globals.d.ts" preserve="true" />
import type { ID } from "../../lib/types/core.ts";
export declare class status extends plugin {
    constructor();
    status(): Promise<import("../../lib/types/core.ts").SendResult>;
    botTime(): string;
    pluginTime(): string;
    count(): Promise<string>;
    getCount(cmd: Record<string, ID | string[] | undefined>): Promise<string>;
    redis(type: "keys" | undefined, key: string): Promise<Partial<Record<"receive" | "send", string | number>>>;
    redisKeysLength(MATCH: string): Promise<number>;
}
