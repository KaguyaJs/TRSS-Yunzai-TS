import type { PluginEvent } from "../../lib/types/events.ts";
export declare class recallReply extends plugin {
    constructor();
    recall(e: PluginEvent): Promise<false | undefined>;
}
