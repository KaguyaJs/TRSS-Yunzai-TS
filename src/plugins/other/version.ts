import type { MiaoApp, MiaoCommon, MiaoModule, MiaoVersion } from "../../lib/types/optional.ts"

let App: MiaoApp | undefined, Common: MiaoCommon | undefined, Version: MiaoVersion | undefined
try {
  const name: string = "#miao"
  App = ((await import(name)) as MiaoModule).App
  Common = ((await import(name)) as MiaoModule).Common
  Version = ((await import(name)) as MiaoModule).Version
} catch {}

export let version = {}
if (App) {
  let app = App.init({
    id: "version",
    name: "版本",
    desc: "版本",
  })

  app.reg({
    version: {
      rule: /^#版本$/,
      desc: "【#帮助】 版本介绍",
      fn: async function (e) {
        let { changelogs, currentVersion } = (Version as MiaoVersion).readLogFile("root")
        return await (Common as MiaoCommon).render(
          "help/version-info",
          {
            currentVersion,
            changelogs,
            name: "TRSS-Yunzai",
            elem: "cryo",
            pluginName: false,
            pluginVersion: false,
          },
          { e, scale: 1.2 },
        )
      },
    },
  })

  version = app.v3App()
}
