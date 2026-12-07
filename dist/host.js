import { registerHooks } from "node:module";
const project = new URL("../", import.meta.url);
const source = new URL("src/", project).href;
const output = new URL("dist/", project).href;
const extensions = [new URL("plugins/", project).href, new URL("renderers/", project).href];
const development = import.meta.url.startsWith(source);
registerHooks({
    resolve(specifier, context, nextResolve) {
        const parent = context.parentURL ?? "";
        if (specifier === "trss-yunzai" || specifier.startsWith("trss-yunzai/")) {
            if (extensions.some(directory => parent.startsWith(directory))) {
                context = { ...context, parentURL: project.href + "package.json" };
            }
            if (development && specifier === "trss-yunzai" && context.parentURL?.startsWith(project.href))
                return nextResolve(source + "index.ts", context);
        }
        if (!development)
            return nextResolve(specifier, context);
        if (specifier.startsWith(".") || specifier.startsWith("file:")) {
            const target = new URL(specifier, context.parentURL);
            if (target.href.startsWith(output) && target.pathname.endsWith(".js")) {
                const implementation = new URL(target.href.slice(output.length), source);
                implementation.pathname = implementation.pathname.slice(0, -3) + ".ts";
                return nextResolve(implementation.href, context);
            }
        }
        return nextResolve(specifier, context);
    },
});
