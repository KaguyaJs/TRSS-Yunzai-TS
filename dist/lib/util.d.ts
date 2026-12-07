import type { Dirent, GlobOptions, GlobOptionsWithoutFileTypes, Stats, StatOptions, MakeDirectoryOptions, RmOptions, PathLike } from "node:fs";
import type { EventEmitter } from "node:events";
import type { BufferOptions, CmdStartOptions, ExecOptions, ExecResult, FileTypeInput, FileDescriptor, LogLevel, LogObjectOptions, MaybePromise } from "./types/core.ts";
import type { DatabaseMap, PersistentMap, WritableMap } from "./types/storage.ts";
declare const utilInstance: {
    stat: {
        start_time: number;
    } | undefined;
    makeLogID(id?: unknown): {};
    isLogLevelEnabled(level: LogLevel): boolean;
    makeLog(level: LogLevel, msg: unknown, id?: unknown, force?: boolean): void;
    makeError<T extends object[]>(msg: string | undefined, ...obj: T): Error & T[number];
    fsStat(path: PathLike, opts?: StatOptions & {
        bigint?: false;
    }): Promise<Stats | false>;
    mkdir(dir: PathLike, opts?: MakeDirectoryOptions): Promise<boolean>;
    rm(file: PathLike, opts?: RmOptions): Promise<boolean>;
    glob(path: string, opts?: GlobOptionsWithoutFileTypes & {
        force?: boolean;
    }): Promise<string[]>;
    glob(path: string, opts: GlobOptions & {
        force?: boolean;
    }): Promise<(string | Dirent)[]>;
    download(url: string, file?: string, opts?: BufferOptions): Promise<{
        url: string;
        file: string;
        buffer: Buffer | string;
    }>;
    makeMap<K, V>(parent_map: DatabaseMap, parent_key: string, map: Map<K, V>): PersistentMap<K, V>;
    setMap(map: DatabaseMap, set: (key: string, value: unknown) => unknown, key: string, value: unknown): Promise<DatabaseMap>;
    delMap(map: DatabaseMap, del: (key: string) => boolean, key: string): Promise<boolean>;
    importMap<TMap extends WritableMap>(dir: string, map: TMap): Promise<TMap>;
    getMap(dir: string): Promise<Map<string, unknown> | PersistentMap<string, unknown>>;
    StringOrNull(data: unknown): string;
    StringOrBuffer(data: Buffer, base64: true): string;
    StringOrBuffer(data: Buffer, base64?: boolean): string | Buffer;
    getCircularReplacer(): (this: unknown, key: string, value: unknown) => unknown;
    String(data: unknown, opts?: string | number): string;
    Loging(data: unknown, opts?: boolean | LogObjectOptions): string;
    Buffer(data: unknown, opts?: BufferOptions): Promise<string | Buffer>;
    fileType(data: FileTypeInput, opts?: BufferOptions): Promise<FileDescriptor>;
    exec(cmd: string | string[], opts?: ExecOptions): Promise<ExecResult>;
    cmdPath(cmd: string, opts?: ExecOptions): Promise<string | false>;
    cmdStart(cmd: string, args?: string[], opts?: CmdStartOptions): import("child_process").ChildProcess;
    getTimeDiff(time1?: number, time2?: number): string;
    promiseEvent(event: EventEmitter, resolve: string, reject?: string | false, timeout?: number): Promise<unknown>;
    sleepTimeout: symbol;
    sleep<T = never>(time: number, promise?: PromiseLike<T> | T): Promise<T | symbol>;
    debounceTime: symbol;
    debounce<Args extends unknown[], Result>(func: (...args: Args) => MaybePromise<Result>, time?: number): (this: Record<symbol, number | undefined> | void, ...args: Args) => Promise<Result>;
};
export default utilInstance;
