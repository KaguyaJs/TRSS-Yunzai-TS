import type { Dayjs as DateValue, OpUnitType, UnitTypeLongPlural } from "dayjs";
type DurationUnit = Exclude<OpUnitType, "date" | "dates">;
type DurationUnits = Partial<Record<Exclude<UnitTypeLongPlural, "dates"> | "weeks", number>>;
interface CreateDuration {
    (units: DurationUnits): Duration;
    (time: number, unit?: DurationUnit): Duration;
    (iso: string): Duration;
}
interface DurationMath extends CreateDuration {
    (duration: Duration): Duration;
}
type TimeUnit = "milliseconds" | "seconds" | "minutes" | "hours" | "days" | "weeks" | "months" | "years";
type Duration = Record<TimeUnit | `as${Capitalize<TimeUnit>}`, () => number> & {
    clone(): Duration;
    humanize(withSuffix?: boolean): string;
    get(unit: DurationUnit): number;
    as(unit: DurationUnit): number;
    add: DurationMath;
    subtract: DurationMath;
    toJSON(): string;
    toISOString(): string;
    format(pattern?: string): string;
    locale(name: string): Duration;
};
declare module "dayjs" {
    interface Dayjs {
        add(duration: Duration): DateValue;
        subtract(duration: Duration): DateValue;
    }
    const duration: CreateDuration;
    function isDuration(input: unknown): input is Duration;
}
export {};
