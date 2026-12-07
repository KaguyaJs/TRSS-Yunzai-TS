import type { ID } from "../../lib/types/core.ts";
export declare class master extends plugin {
    constructor();
    code(): import("../../lib/types/core.ts").MaybePromise<import("../../lib/types/core.ts").SendResult>;
    edit(file: string, key: string, value: ID): Promise<void>;
    master(): import("../../lib/types/core.ts").MaybePromise<import("../../lib/types/core.ts").SendResult>;
    verify(): Promise<import("../../lib/types/core.ts").SendResult>;
}
