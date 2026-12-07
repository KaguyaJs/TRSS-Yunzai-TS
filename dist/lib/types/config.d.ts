import type { ID, LogObjectOptions } from "./core.ts";
export interface BotConfig {
    log_level: string;
    log_length: number;
    log_object: boolean | LogObjectOptions;
    log_align: string;
    file_watch: boolean;
    plugin_load_timeout: number;
    update_time: number;
    restart_time: number;
    update_cron?: string | string[] | null | undefined;
    restart_cron?: string | string[] | null | undefined;
    stop_cron?: string | string[] | null | undefined;
    start_cron?: string | string[] | null | undefined;
    cache_group_member: boolean;
    online_msg_exp: number;
    file_to_url_time: number;
    file_to_url_times?: number | null | undefined;
    msg_type_count: boolean;
    "/→#": boolean;
    chromium_path?: string | null | undefined;
    puppeteer_ws?: string | null | undefined;
    puppeteer_timeout?: number | null | undefined;
    proxyAddress?: string | null | undefined;
    [extension: string]: unknown;
}
export interface GroupConfig {
    groupCD: number;
    singleCD: number;
    onlyReplyAt: number;
    botAlias: string | string[] | null;
    addLimit: number;
    addPrivate: number;
    addReply: number;
    addAt: number;
    addRecall: number;
    enable?: string[] | null | undefined;
    disable?: string[] | null | undefined;
    [extension: string]: unknown;
}
export interface OtherConfig {
    masterQQ?: ID | ID[] | undefined;
    masterQQs?: ID[] | undefined;
    master?: string | string[] | undefined;
    masters?: Record<string, string[]> | undefined;
    autoFriend: number;
    autoGroup: number;
    autoQuit: number;
    disablePrivate: boolean;
    disableMsg: string;
    disableAdopt: string[];
    whiteGroup?: ID[] | null | undefined;
    whiteUser?: ID[] | null | undefined;
    blackGroup?: ID[] | null | undefined;
    blackUser?: ID[] | null | undefined;
    [extension: string]: unknown;
}
export interface ServerConfig {
    port: number;
    url: string;
    redirect: string;
    auth?: Record<string, string> | null | undefined;
    https?: {
        port: number;
        url: string;
        key: string;
        cert: string;
    } | null | undefined;
    [extension: string]: unknown;
}
export interface RedisConfig {
    path: string;
    host: string;
    port: number;
    username?: string | null | undefined;
    password?: string | null | undefined;
    db: number;
}
export interface MilkyConfig {
    enable: boolean;
    host: string;
    port: number;
    prefix: string;
    access_token: string;
    connection: string;
    http_timeout: number;
    ssl?: boolean | undefined;
    use_ssl?: boolean | undefined;
    webhook: {
        path: string;
    };
    ws: {
        heartbeat: number;
        reconnect_interval: number;
    };
    [extension: string]: unknown;
}
export interface SatoriConfig {
    enable: boolean;
    http_endpoint: string;
    ws_endpoint: string;
    token: string;
    platform: string;
    timeout: number;
    heartbeat_interval: number;
    [extension: string]: unknown;
}
export interface ConfigMap {
    bot: BotConfig;
    group: Record<string, Partial<GroupConfig>> & {
        default: GroupConfig;
    };
    other: OtherConfig;
    server: ServerConfig;
    redis: RedisConfig;
    milky: MilkyConfig;
    satori: SatoriConfig;
    renderer: {
        name?: string | null | undefined;
    };
    db: {
        dialect: string;
        storage: string;
        logging: boolean;
        [extension: string]: unknown;
    };
}
export interface PackageInfo {
    name: string;
    version: string;
    dependencies: Record<string, string>;
    [extension: string]: unknown;
}
