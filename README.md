<div align="center">

# TRSS-Yunzai-TS

Yunzai 应用端，支持多账号，支持协议端：OneBotv11、ComWeChat、GSUIDCore、ICQQ、QQBot、QQ频道、微信、KOOK、Telegram、Discord、OPQBot、Lagrange

[![Stars](https://img.shields.io/github/stars/TimeRainStarSky/Yunzai?color=yellow&label=收藏)](../../stargazers)
[![Downloads](https://img.shields.io/github/downloads/TimeRainStarSky/Yunzai/total?color=blue&label=下载)](../../archive/main.tar.gz)
[![Releases](https://img.shields.io/github/v/release/TimeRainStarSky/Yunzai?color=green&label=发行版)](../../releases/latest)

</div>

- 基于 [Miao-Yunzai](../../../../yoimiya-kokomi/Miao-Yunzai)
- [插件开发与示例](examples/README.md)

这是 TRSS-Yunzai 3.1.3 的 TypeScript 版本。运行需要 **Node.js 24.6.0 或以上版本**、pnpm 和 Redis 或 Valkey。已有 JS 插件可以继续使用原路径。

| 目录或入口 | 用途 |
| --- | --- |
| `src/` | 框架唯一业务源码，包括内置插件和渲染器；开发分支的 `app.js` 直接加载 `src/app.ts`，不需要先编译。 |
| `dist/` | `npm run build` 生成的 ESM JavaScript 和 `.d.ts`。`dist` **发布分支**已带这些文件，启动不需要开发工具或 `src/`。 |
| `lib/`、`plugins/`、`renderers/` | 原路径不变。内置模块旧 JS 只包含兼容说明和转发语句；第三方插件、配置、资源仍放在原位置。 |

**部署选 `dist`，开发选 `main`。** 两个分支都从项目根运行 `node .`。部署请取整个分支，不要只复制名为 `dist/` 的子目录。GitHub Actions 在 Ubuntu 和 Windows 上验证 `main`，两者均通过后才更新发布分支。部署分支没有测试或构建命令。

从已有实例升级时，先停写，备份 `config/config/`、`data/`、插件和资源，以及 Redis/Valkey 数据。在新目录用副本验证账号、插件和截图，再替换原实例；不要让新旧实例同时使用同一账户或可写数据库。回退时恢复匹配的旧代码、依赖和备份，不需要把旧插件转换为 TS。

## TRSS-Yunzai 后续计划

先刨坑，但也许会咕咕咕

- 完善现有协议端
- 支持更多协议端

项目仅供学习交流使用，严禁用于任何商业用途和非法行为

## 安装教程

<details><summary>上游脚本安装（不安装此 fork）</summary>

- [🌌 TRSS](https://TRSS.me)
- [🔼 Vercel](https://TRSS-Script.Vercel.app)
- [🐱 GitHub](https://TimeRainStarSky.GitHub.io/TRSS_Script)
- [🇬 Gitee](https://Gitee.com/TimeRainStarSky/TRSS_Script)

</details>

<details><summary>手动安装</summary>

> 环境准备：Windows/Linux/MacOS/Android  
> [Node.js](https://nodejs.org)、[Valkey](https://valkey.io) 或 Redis、[Git](https://git-scm.com)。使用 Puppeteer 截图时还需要兼容的浏览器。保留 pnpm 默认的链接解析，不要设置 `--preserve-symlinks`。

1. Git Clone 项目

```sh
git clone --branch dist --single-branch https://github.com/KaguyaJs/TRSS-Yunzai-TS.git Yunzai
```

要修改框架源码，请把命令中的 `--branch dist` 改为 `--branch main`。上游镜像和脚本默认安装的是原项目。

2. 安装 [pnpm](https://pnpm.io/zh/installation) 和依赖

```sh
cd Yunzai
npm i -g pnpm@11.3.0
pnpm install --frozen-lockfile
```

3. 前台运行

| 操作 | 命令 |
| ---- | ---- |
| 启动 | node . |
| 停止 | node . stop |
| 守护 | node . daemon |

4. 使用 [pm2](https://pm2.keymetrics.io) 后台运行

| 操作 | 命令 |
| ---- | ---- |
| 启动 | pnpm start |
| 停止 | pnpm stop |
| 日志 | pnpm log |

5. 开机自启

```sh
pnpm start
pnpm pm2 save
pnpm pm2 startup
```

</details>

<details><summary>上游 Docker 安装（默认使用原项目）</summary>

```sh
bash <(curl -L https://git.trss.me/Yunzai/raw/main/lib/tools/docker.sh)
```

<details><summary>镜像源</summary>

```sh
bash <(curl -L https://github.com/TimeRainStarSky/Yunzai/raw/main/lib/tools/docker.sh)
bash <(curl -L https://gitee.com/TimeRainStarSky/Yunzai/raw/main/lib/tools/docker.sh)
bash <(curl -L https://raw.gitcode.com/TimeRainStarSky/Yunzai/raw/main/lib/tools/docker.sh)
```

</details>

| 参数 | 描述 | 默认值 |
| ---- | ---- | ------ |
| DIR | 安装文件夹 | $HOME/Yunzai |
| CMD | 启动命令 | tsyz |
| CMDPATH | 命令文件夹 | /usr/local/bin |
| DKNAME | 容器名 | Yunzai |
| DKURL | Docker 源 | docker.m.daocloud.io |
| GITURL | GIT 源 | https://git.trss.me/Yunzai |
| APTURL | APT 源 | mirrors.ustc.edu.cn |
| APTDEP | APT 依赖 | chromium fonts-lxgw-wenkai fonts-noto-color-emoji |
| NPMURL | NPM 源 | https://registry.npmmirror.com |

- 参数修改方法

```sh
参数1="值1" 参数2="值2" bash <(x)
```

| 操作 | 命令 |
| ---- | ---- |
| 连接 | tsyz |
| 断开 | Ctrl+P+Q |
| 启动 | tsyz start |
| 重启 | tsyz restart |
| 停止 | tsyz stop |
| 日志 | tsyz log 行数 |
| 命令 | tsyz 命令 |

</details>

<details><summary>上游 Windows 安装程序</summary>

- [🐱 GitHub](https://GitHub.com/TimeRainStarSky/Yunzai-Windows-Installer/releases)
- [🇬 GitCode](https://GitCode.com/TimeRainStarSky/Yunzai-Windows-Installer/releases)

</details>

## 使用教程

1. 推荐安装插件(可选)

```
#安装genshin
#安装miao-plugin
#安装TRSS-Plugin
```

2. 启动协议端

- [Philia - 新协议开发中](../../../../TRSSo/Yunzai-Philia-Plugin)

<details><summary>WebSocket</summary><blockquote>

<details><summary>OneBotv11</summary><blockquote>

<details><summary>go-cqhttp</summary><blockquote>

  下载运行 [go-cqhttp](https://docs.go-cqhttp.org)，选择反向 WebSocket，修改 `config.yml`，以下为必改项：

  ```yaml
  uin: 账号
  password: '密码'
  post-format: array
  universal: ws://localhost:2536/OneBotv11
  ```

</blockquote></details>

<details><summary>LLOneBot</summary><blockquote>

  下载安装 [LLOneBot](https://github.com/LLOneBot/LLOneBot)，启用反向 WebSocket，添加地址：

  ```
  ws://localhost:2536/OneBotv11
  ```

</blockquote></details>

<details><summary>Shamrock</summary><blockquote>

  下载安装 [Shamrock](https://whitechi73.github.io/OpenShamrock)，启用被动 WebSocket，添加地址：

  ```
  ws://localhost:2536/OneBotv11
  ```

</blockquote></details>

<details><summary>Lagrange</summary><blockquote>

  下载运行 [Lagrange.OneBot](https://lagrangedev.github.io/Lagrange.Doc/Lagrange.OneBot)，修改 `appsettings.json` 中 `Implementations`：

  ```json
  {
    "Type": "ReverseWebSocket",
    "Host": "localhost",
    "Port": 2536,
    "Suffix": "/OneBotv11",
    "ReconnectInterval": 5000,
    "HeartBeatInterval": 5000,
    "AccessToken": ""
  }
  ```

</blockquote></details>

</blockquote></details>

<details><summary>ComWeChat</summary><blockquote>

下载运行 [ComWeChat](https://justundertaker.github.io/ComWeChatBotClient)，修改 `.env`，以下为必改项：

```python
websocekt_type = "Backward"
websocket_url = ["ws://localhost:2536/ComWeChat"]
```

<blockquote></details>

<details><summary>GSUIDCore</summary><blockquote>

下载运行 [GenshinUID 插件](https://docs.sayu-bot.com/LinkBots/AdapterList.html)，GSUIDCore 连接地址 修改为：

```
ws://localhost:2536/GSUIDCore
```

<blockquote></details>

<details><summary>OPQBot</summary><blockquote>

下载运行 [OPQBot](https://opqbot.com)，启动参数添加：

```
-wsserver ws://localhost:2536/OPQBot
```

</blockquote></details>

</blockquote></details>

<details><summary>插件</summary>

- [ICQQ](../../../Yunzai-ICQQ-Plugin)
- [QQBot](../../../Yunzai-QQBot-Plugin)
- [WeChat](../../../Yunzai-WeChat-Plugin)
- [KOOK](../../../Yunzai-KOOK-Plugin)
- [Telegram](../../../Yunzai-Telegram-Plugin)
- [Discord](../../../Yunzai-Discord-Plugin)
- [Route](../../../Yunzai-Route-Plugin)

</details>

3. 设置主人：发送 `#设置主人`，日志获取验证码并发送

## 开发

- **写插件：** 从 `trss-yunzai` 导入 `Plugin`、`Bot`、`segment` 等。参见[示例与类型提示设置](examples/README.md)。
- **改框架：** 在 `main` 直接编辑 `src/`。`node app.js` 运行源码；`npm run build` 生成 JS 和声明；只需要编辑器提示可用 `npm run build:types`。
- **验证改动：** 完整克隆 `main` 并安装开发依赖后运行 `npm run check`。兼容性测试要读取上游 3.1.3 的 Git 提交，浅克隆可能不含该对象。要检查发布包，构建后执行 `node scripts/release.ts ./release-preview`，目标目录须不存在。

## 班级群(¿

1. [用户(897643592)](https://qm.qq.com/q/7NxbviGbj)
2. [开发者(833565573)](https://qm.qq.com/q/oFJR8VVECA)
3. [机器人(907431599)](https://qm.qq.com/q/oCBOrfE29U)

## 致谢

| Nickname | Contribution |
| -------- | ------------ |
| [Yunzai-Bot](../../../../Le-niao/Yunzai-Bot) | 乐神的 Yunzai-Bot |
| [Miao-Yunzai](../../../../yoimiya-kokomi/Miao-Yunzai) | 喵喵的 Miao-Yunzai |
