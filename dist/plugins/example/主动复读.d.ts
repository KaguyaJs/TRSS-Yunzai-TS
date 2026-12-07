/// <reference path="../../lib/types/globals.d.ts" preserve="true" />
export declare class example2 extends plugin {
    constructor();
    /** 复读 */
    repeat(): Promise<import("../../index.ts").SendResult>;
    /** 接受内容 */
    doRep(): import("../../index.ts").MaybePromise<import("../../index.ts").SendResult>;
}
