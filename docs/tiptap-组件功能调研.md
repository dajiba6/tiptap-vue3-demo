# Tiptap 组件功能调研（面向 Vue3 Markdown 编辑器 Demo）

更新时间：2026-02-27（基于 Tiptap 官网文档）

## 1. 结论先看

- Tiptap 是 **headless 编辑器框架**，核心思路是“基础编辑器 + 按需扩展（Extensions）”。
- 你当前要做的网页 Markdown 编辑器，技术上可以走两条路：
  - 富文本为主：`StarterKit` 起步，再逐步加图片/视频/提及/表格等节点。
  - Markdown 为主：引入 `@tiptap/markdown` 做 Markdown <-> JSON 双向转换。
- 图片和文件上传，Tiptap 只负责编辑器侧事件与渲染，不负责服务端存储，需要你自己实现上传接口。

## 2. 基础能力（开箱即可）

推荐起步包：`@tiptap/starter-kit`

`StarterKit` 已包含常见能力：

- 节点（Nodes）：段落、标题、引用、有序/无序列表、代码块、分割线等
- 标记（Marks）：粗体、斜体、删除线、链接、下划线（v3）
- 功能：撤销/重做、光标增强等

适合你现在“先做一个简单 demo”的目标。

## 3. 内容能力（你后面会用到）

### 3.1 图片

- 扩展：`@tiptap/extension-image`
- 能力：渲染 `<img>` 节点，支持块级/行内配置
- 注意：**不包含上传服务**，仅负责编辑器中展示与节点操作

### 3.2 文件粘贴/拖拽

- 扩展：`@tiptap/extension-file-handler`
- 能力：统一处理粘贴和拖拽文件事件，支持 MIME 类型过滤
- 注意：**不包含上传服务**，你需要在回调里调用后端上传，然后再插入对应节点（如 image/audio）

### 3.3 视频

Tiptap 当前官方节点里常见的是平台嵌入型：

- `@tiptap/extension-youtube`：插入 YouTube
- `@tiptap/extension-twitch`：插入 Twitch

说明：如果你要“本地视频文件上传 + 播放”，通常要自定义节点（或找社区扩展）并自己做上传与安全策略。

### 3.4 音频

- 扩展：`@tiptap/extension-audio`
- 能力：原生 `<audio>` 嵌入，支持 controls/autoplay/loop 等
- 场景：课程讲解音频、播客片段等

### 3.5 表格/任务清单/提及

- 表格：`@tiptap/extension-table`（或 `TableKit`）
- 任务清单：`TaskList` + `TaskItem`
- 提及：`@tiptap/extension-mention`（支持 `@` 触发与异步建议）

## 4. Markdown 能力（你项目非常相关）

- 扩展：`@tiptap/markdown`
- 能力：Markdown 与 Tiptap JSON 双向转换
- 现状：文档标注为 **Beta/early release**，可用但要预留兼容与测试空间
- 已知限制（官方文档提到）：
  - 评论（Comments）等高级能力不一定可完整映射到 Markdown
  - Markdown 表格语法对复杂单元格内容有表达限制

这意味着：

- 如果你把 Markdown 当作主存储格式，建议先定义“支持语法子集”
- 对超出 Markdown 表达力的富文本能力（复杂评论、复杂布局）要有降级策略

## 5. 协作与评论（后续产品化能力）

### 5.1 实时协作

- 方案：`Collaboration` + `CollaborationCaret`，底层基于 Yjs/CRDT
- 生态：可接 Tiptap Collaboration/Hocuspocus 方案
- 能力：多人同编、光标/选区感知、版本能力扩展

### 5.2 评论系统

- `Comments` 文档显示可做：线程评论、节点评论、提及、Webhook、REST API
- 计划可用性：文档显示为 Start/Team 计划中的功能（含 Beta 标识）

## 6. 开源与付费边界（选型要点）

按官网当前信息，Tiptap 采用“开源核心 + 平台能力付费”的结构：

- 开源核心适合：单机编辑、基础富文本、部分媒体节点、基础扩展开发
- 付费计划更偏向：协作云能力、评论 API、Pages、转换服务、AI 能力等

建议在你这个 demo 阶段先用开源扩展把编辑体验做完整，后续再决定是否接入付费平台能力。

## 7. 针对你当前项目的建议路线

### 阶段 A（现在）

- Vue3 + `StarterKit`
- 基础工具栏（标题/粗体/列表/代码）
- 先跑通内容保存（HTML 或 JSON）

### 阶段 B（近期）

- 加 `@tiptap/markdown`，明确支持的 Markdown 子集
- 加 `Image` + `FileHandler`，接入你自己的上传接口
- 增加“预览模式/源码模式”（可选）

### 阶段 C（中期）

- 视频策略二选一：
  - 先做 YouTube/Twitch 嵌入
  - 或自定义本地视频节点 + 上传服务
- 评估是否引入评论/协作（若要多人内容生产）

## 8. 官网参考链接

- 扩展总览：https://tiptap.dev/docs/editor/extensions/overview
- StarterKit：https://tiptap.dev/docs/editor/extensions/functionality/starterkit
- Image：https://tiptap.dev/docs/editor/extensions/nodes/image
- FileHandler：https://tiptap.dev/docs/editor/extensions/functionality/filehandler
- YouTube：https://tiptap.dev/docs/editor/extensions/nodes/youtube
- Twitch：https://tiptap.dev/docs/editor/extensions/nodes/twitch
- Audio：https://tiptap.dev/docs/editor/extensions/nodes/audio
- Markdown 介绍：https://tiptap.dev/docs/editor/markdown
- Markdown 基础使用：https://tiptap.dev/docs/editor/markdown/getting-started/basic-usage
- Collaboration 总览：https://tiptap.dev/docs/collaboration/getting-started/overview
- Comments 总览：https://tiptap.dev/docs/comments/getting-started/overview
- Pricing：https://tiptap.dev/pricing

