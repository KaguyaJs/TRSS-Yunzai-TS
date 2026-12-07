import type { Level } from "level";
export type DatabaseMap = Map<string, unknown> & {
    db: Level<string, unknown>;
};
export type PersistentMap<K, V> = Omit<Map<K, V>, "set" | "delete"> & {
    set(key: K, value: V): Promise<PersistentMap<K, V>>;
    delete(key: K): Promise<boolean>;
    db?: Level<string, unknown> | undefined;
};
export interface WritableMap {
    set(key: string, value: unknown): unknown;
}
