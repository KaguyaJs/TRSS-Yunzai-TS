/// <reference path="../../lib/types/globals.d.ts" preserve="true" />
export declare class sendLog extends plugin {
    lineNum: number | string | undefined;
    maxNum: number;
    logFile: string;
    errFile: string;
    keyWord: string | undefined;
    constructor();
    sendLog(): Promise<import("../../index.ts").SendResult>;
    getLog(logFile: string): Promise<string[]>;
}
