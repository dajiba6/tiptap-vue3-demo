# Agent 接入开发文档 v1（面向新手）

更新时间：2026-03-03  
适用项目：`my-tiptap-project-vue3`

---

## 1. 文档目标

这份文档用于明确：  
“如何给当前 Markdown 编辑器接入一个 Agent，用来控制选中、跳转、滚动预览等行为”。

当前阶段只做 **MVP（最小可用版本）**：

1. Agent 能调用前端命令。
2. 编辑器能执行选中、跳转、滚动。
3. 可以在浏览器里可视化验证。

推荐先读：

1. `docs/架构总览-v1.md`（当前真实代码结构）
2. `docs/命令手册-v1.md`（命令参数与返回）
3. `docs/故障排查手册-v1.md`（排错路径）

说明：本文件第 11、12 节主要是“已完成开发记录”；如果你想快速定位当前代码入口，优先看第 2 节。

---

## 2. 当前项目结构（重构后）

### 2.1 页面编排层（`src/App.vue` + `src/app/*.js`）

1. `src/App.vue`：页面容器，负责把各模块“组装起来”。
2. `src/app/useAgentPolling.js`：命令轮询、执行、结果回执、`window.editorAgent` 桥接入口。
3. `src/app/useSharedDocument.js`：共享文档加载/保存与媒体 URL 解析。
4. `src/app/useAppShell.js`：顶部菜单与页面壳状态。

### 2.2 编辑器能力层（`src/components` + `src/editor`）

1. `src/components/TiptapEditor.vue`：编辑器容器，暴露 `executeCommand` / `focusComment` 等能力。
2. `src/components/TiptapEditor/EditorToolbar.vue`：工具栏渲染。
3. `src/components/TiptapEditor/EditorCanvas.vue`：编辑画布渲染与交互容器。
4. `src/components/TiptapEditor/CommentSidebar.vue`：评论侧栏。
5. `src/editor/useEditorCommands.js`：命令执行核心（`jump_text/jump_heading/select_range` 等）。

### 2.3 接口层与本地后端

1. `src/api/agentApi.js`：提交/轮询/回执/历史查询接口封装。
2. `src/api/sharedApi.js`：文档与媒体接口封装。
3. `vue.config.js`：开发期本地后端中间件（`/__shared-api/*`）。

---

## 3. 为什么先做前端接口

你现在是新手，建议先做“前端本地可调用”的版本，原因：

1. 路径最短，马上看到效果。
2. 出错范围小，便于排查。
3. 后续再接后端或 LLM 时，只是“换命令来源”，不改核心编辑器逻辑。

简单说：  
先把“编辑器能被命令控制”做好，再把“命令从哪来”接进来。

---

## 4. 第一阶段功能范围（MVP）

先只做 4 个命令：

1. `select_range`：选中文本区间（`from` / `to`）
2. `scroll_to_selection`：滚动到当前选区
3. `jump_heading`：按标题文本跳转
4. `focus_comment`：按评论 ID 跳转到评论范围
5. `jump_text`：按普通文本关键字跳转

---

## 5. 技术方案（本阶段）

### 5.1 在 `TiptapEditor.vue` 新增对外方法

通过 `defineExpose` 暴露：

- `selectRange({ from, to })`
- `scrollToSelection()`
- `jumpToHeading({ text })`
- `focusComment(commentId)`（已有内部函数，可直接复用或包装）

返回统一结果：

```js
{ ok: true, data?: any }
{ ok: false, message: '...' }
```

### 5.2 在 `App.vue` 增加命令分发器

新增一个方法：

- `executeEditorCommand(commandPayload)`

职责：

1. 校验命令格式
2. 根据 `type` 路由到 `editorRef.value` 暴露的方法
3. 返回统一结果

建议命令结构：

```json
{
  "type": "select_range",
  "payload": { "from": 5, "to": 20 }
}
```

### 5.3 暴露调试入口（开发期）

在 `App.vue` 的 `onMounted` 里挂一个全局调试对象：

```js
window.editorAgent = {
  execute: executeEditorCommand,
}
```

这样你可以在浏览器控制台直接测试。

---

## 6. 开发顺序（按这个来就行）

1. 在 `TiptapEditor.vue` 写 4 个对外方法 + `defineExpose`
2. 在 `App.vue` 写 `executeEditorCommand`
3. 在 `window.editorAgent` 挂 `execute`
4. 浏览器控制台逐条测试
5. 记录测试结果（成功/失败案例）

---

## 7. 手动测试清单（不依赖后端）

启动：

```bash
cd my-tiptap-project-vue3
npm run serve
```

在页面打开后，浏览器控制台执行：

```js
await window.editorAgent.execute({
  type: 'select_range',
  payload: { from: 1, to: 10 },
})
```

```js
await window.editorAgent.execute({
  type: 'scroll_to_selection',
  payload: {},
})
```

```js
await window.editorAgent.execute({
  type: 'jump_heading',
  payload: { text: 'Week 3 Shared Demo Editor' },
})
```

期望：

1. 选区变化可见。
2. 页面滚动到对应位置。
3. 返回结构统一（`ok/message`）。

---

## 8. 当前缺失项（后续迭代）

本阶段先不做，但后续需要：

1. 命令鉴权（避免任意脚本控制编辑器）
2. 命令日志（谁在什么时候执行了什么）
3. 更稳定的锚点体系（标题 ID / block ID）

---

## 9. 风险与边界

1. Tiptap 的位置索引（`from/to`）基于文档结构，不是纯字符串下标。
2. 标题重名时 `jump_heading` 需要明确策略（默认跳第一个）。
3. 文档很长时，滚动体验要避免抖动（必要时加节流）。

---

## 10. 下一步（紧接本文件）

下一步就进入开发：

1. 在 `TiptapEditor.vue` 增加 4 个 Agent 可调用方法。
2. 在 `App.vue` 增加命令分发器与 `window.editorAgent` 入口。
3. 你用控制台跑通命令，我再带你做第二阶段（后端命令接口）。

---

## 11. 本次开发已完成（2026-03-02）

### 11.1 开发前快照

- 仓库：`my-tiptap-project-vue3`
- 基线 commit：`1fc424e19436b408b7a1e1bc18abaf831d5da28f`
- 保护标签：`pre-agent-control-20260302`
- 开发分支：`codex/agent-command-mvp`

### 11.2 已落地代码

1. `src/components/TiptapEditor.vue`
   - 新增并通过 `defineExpose` 暴露：
     - `selectRange({ from, to })`
     - `scrollToSelection()`
     - `jumpToHeading({ text, level?, occurrence? })`
     - `focusComment(commentId)`（已统一返回结果并带滚动）
   - 新增公共能力：
     - 选区参数标准化（越界自动裁剪）
     - 统一返回结构：`{ ok, message?, data? }`
2. `src/App.vue`
   - 新增 `executeEditorCommand(commandPayload)` 命令分发器。
   - 支持命令：
     - `select_range`
     - `scroll_to_selection`
     - `jump_heading`
     - `jump_text`
     - `inspect_text_nodes`
     - `focus_comment`
   - 新增开发期调试入口：
     - `window.editorAgent.execute(...)`
     - `window.editorAgent.commands`

### 11.3 现在可直接用的调用示例

```js
await window.editorAgent.execute({
  type: 'select_range',
  payload: { from: 1, to: 20 },
})
```

```js
await window.editorAgent.execute({
  type: 'scroll_to_selection',
  payload: {},
})
```

```js
await window.editorAgent.execute({
  type: 'jump_heading',
  payload: { text: 'Week 3 Shared Demo Editor', occurrence: 1, smooth: true },
})
```

```js
await window.editorAgent.execute({
  type: 'jump_text',
  payload: { text: 'shared across LAN users', occurrence: 1, smooth: true },
})
```

```js
await window.editorAgent.execute({
  type: 'inspect_text_nodes',
  payload: { limit: 20, includeMarks: true },
})
```

```js
await window.editorAgent.execute({
  type: 'focus_comment',
  payload: { commentId: 'c_xxx_xxx' },
})
```

### 11.4 历史计划项（状态更新）

1. 服务端命令入口（`POST /__shared-api/agent/command`）- 已完成
2. 命令鉴权与权限边界 - 待做
3. 命令日志与审计 - 待做
4. 稳定锚点体系（标题 ID / block ID）- 待做

### 11.5 跳转体验优化（本次新增）

- `jump_heading` 默认采用平滑滚动（更接近“快速滑过去”而非瞬时跳变）。
- 讲解模式可关闭高亮，仅滚动：`payload.select = false`（适用于 `jump_heading/jump_text/focus_comment`）。
- 需要瞬移时可显式关闭：

```js
await window.editorAgent.execute({
  type: 'jump_heading',
  payload: { text: 'Week 3 Shared Demo Editor', smooth: false },
})
```

### 11.6 节点验证命令（本次新增）

- `inspect_text_nodes`：返回当前文档中的文本节点列表，用于验证：
  - `jump_text` 为什么能覆盖整篇文档（全文 `descendants` 扫描）
  - 文本被 mark/格式切分后的真实节点边界
  - 每个文本节点对应的 `from/to` 坐标

示例（仅看包含某关键词的文本节点）：

```js
await window.editorAgent.execute({
  type: 'inspect_text_nodes',
  payload: {
    query: 'demo',
    caseSensitive: false,
    limit: 50,
    includeMarks: true,
  },
})
```

---

## 12. 第二阶段已完成：后端命令通道（2026-03-02）

### 12.1 已实现能力

1. `POST /__shared-api/agent/command`：提交命令到队列
2. `GET /__shared-api/agent/command/poll`：前端轮询拉取待执行命令
3. `POST /__shared-api/agent/command/result`：前端回传执行结果

当前实现位置：

- 服务端中间件：`my-tiptap-project-vue3/vue.config.js`
- 前端轮询与执行：`my-tiptap-project-vue3/src/App.vue`

### 12.2 命令流转

1. 外部 Agent 调 `POST /agent/command` 提交命令（pending）
2. 浏览器端定时 `poll`，拿到命令后调用 `executeEditorCommand(...)`
3. 执行结果回传 `POST /agent/command/result`
4. 队列中命令状态从 `pending -> dispatched -> completed/failed`

### 12.3 轮询策略（当前）

- 轮询间隔：`900ms`
- 客户端标识：页面加载时生成一次 `AGENT_CLIENT_ID`
- 防重入：`agentPollInFlight` 防并发
- 超时重派发：服务端对 `dispatched` 超过 `30s` 的命令回收为 `pending`

### 12.4 安全边界（当前）

- 命令类型白名单（服务端）：  
  `select_range` / `scroll_to_selection` / `jump_heading` / `jump_text` / `inspect_text_nodes` / `focus_comment`
- `payload` 必须是对象（数组/非对象会被归一为空对象）
- `command id` / `client id` 做了格式校验

### 12.5 端到端验收（curl）

先启动前端（页面必须打开，轮询才会执行）：

```bash
cd /Users/chaoyining/Work/TutorAgent/slides/md_lecture/tiptap-demo/my-tiptap-project-vue3
npm run serve
```

提交一条跳转命令（`<PORT>` 以 `npm run serve` 输出为准）：

```bash
curl -X POST 'http://localhost:<PORT>/__shared-api/agent/command' \
  -H 'content-type: application/json' \
  -d '{
    "type": "jump_text",
    "payload": { "text": "shared across LAN users", "smooth": true, "occurrence": 1 }
  }'
```

预期：

1. 页面自动跳转到对应文本
2. 命令状态变为 `completed`（如果执行失败则 `failed`）

### 12.6 下一步建议（第三阶段）

1. 增加 `GET /__shared-api/agent/command/history`（可视化查看最近命令与结果）
2. 在命令提交接口加入鉴权 token（最小权限）
3. 轮询升级为 WebSocket（降低延迟与空轮询开销）

### 12.7 常见问题（FAQ）

1. `GET /__shared-api/agent/command/poll` 返回 `404`  
   通常是 `vue.config.js` 改动后未重启 dev server。请先 `Ctrl+C` 停掉再 `npm run serve`。
2. 明明服务启动了仍然 `404`  
   常见是端口不一致（例如页面在 `8080`，新服务在 `8081`）。请以终端输出端口为准。
