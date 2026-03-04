# Tiptap Markdown Editor Demo (Vue 3)

一个基于 `Vue 3 + Tiptap` 的 Markdown 编辑器 Demo，包含：

1. Markdown 导入/导出
2. 评论（comment mark）与侧栏联动
3. 图片/视频上传与引用回填
4. 表格、任务列表、Callout、数学公式
5. 本地共享文档存储（开发期）
6. Agent 命令控制链路（提交 -> 轮询 -> 执行 -> 回执）

---

## 1. 适用场景

1. 快速验证富文本/Markdown 编辑器功能
2. 实验 Agent 对文档编辑行为的控制
3. 作为后续产品化编辑器的原型骨架

---

## 2. 技术栈

1. 前端：`Vue 3`, `@tiptap/vue-3`, `@tiptap/*`
2. Markdown：`@tiptap/markdown`
3. 数学公式：`@aarkue/tiptap-math-extension`, `katex`
4. 开发服务：`Vue CLI devServer` + 本地中间件 API（`vue.config.js`）
5. 测试：`Jest`（`vue-cli-plugin-unit-jest`）

---

## 3. 快速开始

### 3.1 安装依赖

```bash
npm install
```

### 3.2 启动开发环境

```bash
npm run serve
```

启动后会输出地址（例如 `http://localhost:8080` 或 `http://localhost:8081`）。

### 3.3 代码质量与构建

```bash
npm run lint
npm run build
```

### 3.4 单元测试

```bash
npm run test:unit
```

---

## 4. 常用目录

```text
src/
  app/                  # 页面编排层（共享文档、Agent 轮询、页面壳状态）
  api/                  # API 封装层（sharedApi / agentApi）
  components/           # 组件层（TiptapEditor + 子组件）
  editor/               # 编辑器领域逻辑（命令、评论、媒体、拖拽等）
  extensions/           # Tiptap 自定义扩展（Callout / Comment）
  styles/

scripts/                # 手工验证脚本（命令历史、状态流转等）
tests/unit/             # Jest 单元测试
.shared-data/           # 开发期本地持久化数据

docs/                   # 项目文档
```

---

## 5. Agent 命令通道（开发期）

当前已实现 API：

1. `POST /__shared-api/agent/command`
2. `GET /__shared-api/agent/command/poll`
3. `POST /__shared-api/agent/command/result`
4. `GET /__shared-api/agent/command/history`

浏览器内也可直接调试：

```js
await window.editorAgent.execute({
  type: 'jump_text',
  payload: { text: 'shared across LAN users', occurrence: 1, smooth: true },
})
```

---

## 6. 文档导航

1. [详细架构文档](./docs/架构总览-v1.md)
2. [Agent 命令手册](./docs/agent命令手册.md)
3. [Agent 接入开发文档](./docs/agent接入开发文档-v1.md)
4. [重构方案](./docs/重构方案-v1.md)
5. [故障排查手册](./docs/故障排查手册-v1.md)

推荐阅读顺序（新手）：

1. 先看 `docs/架构总览-v1.md`（当前真实代码结构）
2. 再看 `docs/重构方案-v1.md`（目标结构与后续计划）
3. 再看 `docs/agent命令手册.md`（Agent 能调用哪些命令）
4. 最后看 `docs/agent接入开发文档-v1.md`（接入历程与注意事项）

---

## 7. 开发约定

1. 每次功能改动后至少执行：`npm run lint`、`npm run build`
2. 涉及命令链路的改动需补充测试或脚本验证
3. 文档与代码同步更新，避免“代码变了文档没变”
