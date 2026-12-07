import type { FrameworkEvent } from "../../lib/types/events.ts";
export declare class disPri extends plugin {
    constructor();
    accept(): Promise<false | "return" | undefined>;
    sendTips(): Promise<void>;
}
export declare class disFriPoke extends plugin<FrameworkEvent> {
    constructor();
    accept(): Promise<"return" | undefined>;
}
