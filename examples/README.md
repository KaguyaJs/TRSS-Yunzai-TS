# 写一个消息插件

把 [TypeScript 示例](typed-plugin/index.ts) 放进测试实例的 `plugins/my-echo/index.ts`，启动框架后发送 `#echo 你好`。插件会 @ 发送者并回复「你好」。更习惯 JavaScript 可以从[传统 JS 示例](legacy-plugin/index.js)开始。`examples/` 本身不会被加载。

```ts
import { Plugin, segment, type MessageEvent } from 'trss-yunzai'

export default class Greeting extends Plugin<MessageEvent> {
  constructor() {
    super({ name: 'greeting', rule: [{ reg: '^#你好$', fnc: 'greet' }] })
  }

  greet() {
    return this.reply([segment.at(this.e.user_id), ' 你好！'])
  }
}
```

**入口如何选择？** 一个插件目录有 `index.js` 时优先使用它。写纯 TS 插件可以只提供 `index.ts`；同名的 JS 和 TS 不会各加载一次。旧的 `apps` 导出、具名导出和 `extends plugin` 写法照常工作。

**从哪里导入？** `Plugin` 是插件基类，`segment` 构造消息段，`Renderer` 是渲染器基类。`Bot`、`logger`、`redis` 和渲染管理器 `renderer` 由正在运行的宿主提供；在插件方法中使用，独立导入 SDK 不会启动机器人。原来从 `../../lib/plugins/plugin.js` 等路径导入的插件不需要改。

**编辑器找不到类型？** 使用 `module: "NodeNext"`。`dist` 分支已带声明；`main` 首次开发插件前在框架根运行 `npm run build:types`。插件若有独立的 `package.json`，可以在其 `devDependencies` 写 `"trss-yunzai": "link:../.."`（假设位于 `plugins/my-echo/`）。这是给编辑器和独立测试用的，不要给宿主打包第二份框架。

包名子路径如 `trss-yunzai/plugins/system/friend.js` 会直接找到对应声明。使用相对路径导入旧 JS 入口时，在插件的 tsconfig 开启 `allowJs` 即可沿转发找到类型。只使用全局变量的 TS 插件可将 `node` 和 `trss-yunzai` 加入 `compilerOptions.types`；不要同时加载旧全局声明库。
