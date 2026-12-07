import type { FrameworkEvent } from "../../lib/types/events.ts";
type RestartEvent = FrameworkEvent;
export declare class Restart extends plugin<RestartEvent> {
    restartOnlinePending: boolean;
    restartOnlineHandler: () => Promise<unknown>;
    restartOnlineRestore: boolean;
    restartTimer: NodeJS.Timeout | null;
    restartDeadline: number;
    restartStopped: boolean;
    restartRemaining: number | null;
    restartOperations: Set<Promise<void | false>> | undefined;
    constructor(e?: RestartEvent);
    key: string;
    init(): void;
    runAutoRestart(): Promise<boolean> | Promise<false | void>;
    scheduleRestart(delay: number): void;
    stopInitialization(): Promise<PromiseSettledResult<false | void>[]>;
    restoreInitialization(): void;
    restartMsg(): Promise<number | import("../../lib/types/core.ts").SendResult>;
    set(isExit?: boolean): Promise<string | null>;
    restart(): Promise<void>;
    stop(time?: number): Promise<number | import("../../lib/types/core.ts").SendResult>;
    exit(): Promise<void>;
}
export {};
