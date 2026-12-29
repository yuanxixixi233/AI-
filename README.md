# 知序 · 金融研习

双语阅读、逐段解析、标注、收藏和练习复盘。此处是公开源码，内置一篇原创示例《订单减少，销量为什么没变？》。

## 项目入口

- [逐版更新日志](CHANGELOG.md) · [修改原因](DECISIONS.md) · [当前进度与换电脑说明](STATE.md)
- [带读与协作规则](AGENTS.md) 和 [解析样板](docs/解析样板.md)
- [DeepSeek 生成提示词](lib/reading-guide.ts) 与 [编辑流程](lib/deepseek-editor.ts)
- [阅读界面](components/full-reader.tsx)、[接口](app/api)、[数据库迁移](drizzle)

## 本地开发

使用 Node.js 22.13 或更高版本及 npm。在项目根目录运行 npm ci，再运行 npx tsc --noEmit 检查类型。使用 npm run build 构建，npm start 启动本地 Worker。该项目依赖 Sites 运行环境和 Cloudflare D1。运行前为自己的环境配置 DB 绑定，在空数据库按文件编号顺序执行 drizzle 目录下的 SQL。托管项目标识为占位值。

账号功能依赖可信网关提供登录身份。部署时必须由网关移除客户端伪造的身份头并验证登录，保护编辑接口。DeepSeek 功能需要在服务端配置 DEEPSEEK_API_KEY，可用 DEEPSEEK_MODEL 指定模型。禁止将密钥放在前端或提交到仓库。

## 数据和版本

公开版不含线上文章库、微信配图、用户笔记、账号记录或密钥。lib/seed-data.json 仅供演示，另外两份解析映射为空。依赖历史文章的测试须在私有环境提供对应数据。请勿把真实内容写回公开仓库。

本次提交保存 2026-12-29 的开发版本，含尚未上线的提示词调整。GitHub 提交不会自动部署到线上。接手开发时先拉取最新代码，核对线上变更，单独备份私有数据。
