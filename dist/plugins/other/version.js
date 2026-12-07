var __rewriteRelativeImportExtension = (this && this.__rewriteRelativeImportExtension) || function (path, preserveJsx) {
    if (typeof path === "string" && /^\.\.?\//.test(path)) {
        return path.replace(/\.(tsx)$|((?:\.d)?)((?:\.[^./]+?)?)\.([cm]?)ts$/i, function (m, tsx, d, ext, cm) {
            return tsx ? preserveJsx ? ".jsx" : ".js" : d && (!ext || !cm) ? m : (d + ext + "." + cm.toLowerCase() + "js");
        });
    }
    return path;
};
let App, Common, Version;
try {
    const name = "#miao";
    App = (await import(__rewriteRelativeImportExtension(name))).App;
    Common = (await import(__rewriteRelativeImportExtension(name))).Common;
    Version = (await import(__rewriteRelativeImportExtension(name))).Version;
}
catch { }
export let version = {};
if (App) {
    let app = App.init({
        id: "version",
        name: "版本",
        desc: "版本",
    });
    app.reg({
        version: {
            rule: /^#版本$/,
            desc: "【#帮助】 版本介绍",
            fn: async function (e) {
                let { changelogs, currentVersion } = Version.readLogFile("root");
                return await Common.render("help/version-info", {
                    currentVersion,
                    changelogs,
                    name: "TRSS-Yunzai",
                    elem: "cryo",
                    pluginName: false,
                    pluginVersion: false,
                }, { e, scale: 1.2 });
            },
        },
    });
    version = app.v3App();
}
