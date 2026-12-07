import type { ExecOptions, Reply } from "../../lib/types/core.ts";
import type { FrameworkEvent } from "../../lib/types/events.ts";
type UpdateEvent = FrameworkEvent & {
    msg: string;
    reply: Reply;
};
export declare class update extends plugin<UpdateEvent> {
    updateStopped: boolean;
    updateOperations: Set<Promise<void | false>> | undefined;
    updateDelay: number | undefined;
    updateDeadline: number;
    updateTimer: NodeJS.Timeout | null;
    updateRemaining: number | null;
    isPkgUp: boolean | undefined;
    isUp: boolean | undefined;
    oldCommitId: string | undefined;
    typeName: string;
    constructor();
    get quiet(): boolean;
    exec(cmd: string, plugin?: string, opts?: ExecOptions): Promise<import("../../lib/types/core.ts").ExecResult>;
    init(): void;
    runAutoUpdate(reschedule?: boolean): Promise<boolean> | Promise<false | undefined>;
    autoUpdate(delay?: number): void;
    stopAutoUpdate(): Promise<PromiseSettledResult<false | void>[]>;
    restoreAutoUpdate(): void;
    update(): Promise<false | undefined>;
    getPlugin(plugin?: string): Promise<string | false>;
    runUpdate(plugin?: string): Promise<boolean>;
    getCommitId(...args: [plugin?: string, opts?: ExecOptions]): Promise<string>;
    getTime(...args: [plugin?: string, opts?: ExecOptions]): Promise<string>;
    getBranch(...args: [plugin?: string, opts?: ExecOptions]): Promise<string>;
    getRemote(branch: string, ...args: [plugin?: string, opts?: ExecOptions]): Promise<string>;
    getRemoteBranch(string: true, ...args: [plugin?: string, opts?: ExecOptions]): Promise<string>;
    getRemoteBranch(string: false, ...args: [plugin?: string, opts?: ExecOptions]): Promise<{
        remote: string;
        branch: string;
    }>;
    getRemoteUrl(branch: string | undefined, hide: boolean, ...args: [plugin?: string, opts?: ExecOptions]): Promise<string | Record<string, string>>;
    gitErrUrl(error: string): string;
    gitErr(plugin: string, stdout: string, error: string): Promise<true | undefined>;
    updateAll(): Promise<false | undefined>;
    updatePackage(): Promise<import("../../lib/types/core.ts").ExecResult>;
    restart(): void;
    getLog(plugin?: string): Promise<"" | import("../../lib/types/core.ts").NodeElement | import("../../lib/types/core.ts").SendResult>;
    updateLog(): Promise<import("../../lib/types/core.ts").SendResult>;
}
export {};
