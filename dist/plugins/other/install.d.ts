/// <reference path="../../lib/types/globals.d.ts" preserve="true" />
export declare class install extends plugin {
    constructor();
    install(): Promise<boolean | void>;
    runInstall(name: string, url: string | undefined, path: string): Promise<false | void>;
    gitErrUrl(error: string): string;
    gitErr(name: string, error: string, stdout: string): Promise<void>;
    restart(): Promise<void>;
}
