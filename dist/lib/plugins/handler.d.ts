import type { FrameworkEvent } from "../types/events.ts";
import type { MaybePromise } from "../types/core.ts";
type HandlerCallback = (e: FrameworkEvent, args: unknown, reject: (message?: string) => void) => MaybePromise<unknown>;
interface HandlerConfig {
    ns?: string | undefined;
    key?: string | undefined;
    event?: string | undefined;
    fn?: HandlerCallback | undefined;
    self?: object | undefined;
    priority?: number | undefined;
}
declare let Handler: {
    add(cfg: HandlerConfig): void;
    del(ns: string | undefined, key?: string): void;
    callAll(key: string, e?: FrameworkEvent, args?: unknown): Promise<void>;
    call(key: string, e: FrameworkEvent, args?: unknown, allHandler?: boolean): Promise<unknown>;
    has(key: string): boolean;
};
export default Handler;
