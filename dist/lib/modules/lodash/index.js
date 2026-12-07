import _ from "es-toolkit/compat";
import { createRequire } from "node:module";
const requireToolkit = createRequire(import.meta.resolve("es-toolkit/package.json"));
const { isIterateeCall } = requireToolkit("./dist/compat/_internal/isIterateeCall.js");
_.defaults = (object, ...sources) => {
    const destination = Object(object);
    const objectProto = Object.prototype;
    let length = sources.length;
    const guard = length > 2 ? sources[2] : undefined;
    if (guard && isIterateeCall(sources[0], sources[1], guard))
        length = 1;
    for (let i = 0; i < length; i++) {
        const source = Object(sources[i] ?? {});
        for (const key in source) {
            const value = destination[key];
            if (value === undefined || (!Object.hasOwn(destination, key) && _.eq(value, Reflect.get(objectProto, key))))
                destination[key] = source[key];
        }
    }
    return destination;
};
export default _;
