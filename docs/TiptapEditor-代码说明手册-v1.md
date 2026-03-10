# TiptapEditor.vue 代码说明手册 v1

更新时间：2026-02-28  
适用工程：`my-tiptap-project-vue3`  
目标文件：`src/components/TiptapEditor.vue`

---

## 1. 这份手册解决什么问题

`TiptapEditor.vue` 是 Demo 的“核心编排层”，它把以下能力全部串起来：

- Tiptap 初始化与扩展注册
- 工具栏交互（文本样式、块级结构、表格、媒体、Callout、Comment）
- 数据持久化（localStorage）与对外 `emit` 桥接
- Markdown 导入/导出闭环
- 媒体上传与 URL 回填（sourceRef -> src）
- 评论侧栏（由 mark 聚合）
- 块拖拽排序（顶层 block）
- 表格浮层（行/列菜单 + 快捷加行/列）

该文件之所以长，是因为它承担了“编辑器行为编排 + UI 交互 + 一部分布局样式”。本手册的目标是让接手同事：

1. 先知道有哪些模块区块和边界。
2. 再能顺着链路定位问题和扩展功能。

---

## 2. 文件结构总览（从上到下）

### 2.1 Template（UI 结构）

主要区域：

1. `toolbar`：工具栏按钮分组（Text / Block / Link / Align / Mark / Table / Media / History）
2. `editor-layout`：
  - `editor-main-column`：编辑器画布（`editorCanvasRef`）+ footer
  - `comment-sidebar`：评论面板（自适应布局：宽屏右侧外置，不够宽会回落到下方文档流）
3. 隐藏的文件输入：
  - `imageInputRef`（图片）
  - `videoInputRef`（视频）

你需要知道的点：

- 编辑器内容由 `<editor-content :editor="editor" />` 渲染。
- 拖拽手柄、拖拽指示线、表格浮层按钮/菜单都“悬浮在 editorCanvasRef 内部绝对定位”。
- 评论面板是单独的 `aside`，但数据来自正文 mark。

### 2.2 Script setup（行为与数据编排）

大致可以按职责切块理解：

1. import：扩展 + 工具函数模块
2. 自定义节点/扩展封装：`ExtendedImage`、`LocalVideo`
3. props/emits：组件对外协议
4. 常量与 UI state：保存 key、工具栏配置、表格/拖拽 UI 状态、评论状态
5. 事件桥接：`notifySaveState / notifyMediaUpload / notifyChange`
6. 初始化来源：`resolveInitialDocument`
7. 表格浮层：find cell/table + `updateTableControls`
8. 块拖拽：top-level block 定位 + move/reorder
9. 持久化：`persistContent` + `schedulePersist`
10. 媒体：上传、插入、回填
11. Callout/Comment：插入、更新、删除、定位
12. Markdown：import/export
13. 生命周期：`useEditor` hooks + `onMounted/onBeforeUnmount`

### 2.3 Style（Notion-like 基线 + 交互细节）

样式主要分三类：

1. 工具栏/布局：sticky、按钮态
2. 文档排版：h1-h6、p、list、blockquote、code、hr、table、img、video
3. 交互叠层：拖拽手柄、拖拽指示线、表格浮层、评论高亮、评论面板

---

## 3. 对外协议（如何被 App.vue 使用）

### 3.1 Props（输入）

关键 props：

- `initialContent` + `contentType`：初始文档（JSON 或 markdown）
- `readonly`：只读模式（禁用工具栏、拖拽、表格菜单、媒体插入等）
- `mediaUploader(file, { type })`：可选，上传到后端并返回引用
- `mediaResolver(sourceRef, { type })`：可选，把稳定引用解析成可访问 URL
- `imageMaxMb` / `videoMaxMb`：大小限制

### 3.2 Emits（输出）

- `save-state-change`：`{ status, label }`，用于顶部状态提示
- `change`：`{ json, html, markdown }`，父组件用于共享同步和缓存导出
- `media-upload`：`{ type, status, name, message? }`，父组件用于展示上传中/成功/失败

### 3.3 Expose（父组件主动调用）

`defineExpose({ importMarkdown, exportMarkdown })`

父组件 `App.vue` 的 More 菜单就是靠这两个方法触发导入/导出。

---

## 4. 初始化链路（从“加载到可编辑”）

### 4.1 初始内容优先级

`resolveInitialDocument`：

1. 优先使用 `props.initialContent`（如果类型匹配）
2. 否则尝试读 `localStorage[STORAGE_KEY]`
3. 失败则回退 `defaultContent`

目的：保证 Demo 刷新可恢复，并且外部传入可覆盖本地草稿。

### 4.2 useEditor 注册扩展

扩展注册顺序（概念上）：

1. `StarterKit`：基础编辑能力（段落/标题/列表/引用/代码块/历史等）
2. marks：Underline、TextStyle、Color、Highlight、Link
3. blocks：TextAlign、Placeholder、CharacterCount、TaskList/TaskItem
4. media：ExtendedImage、LocalVideo
5. custom：Callout、Comment、MathExtension、TableKit
6. Markdown：`@tiptap/markdown`（必须启用，才能 import/export）

### 4.3 onCreate / onUpdate / onSelectionUpdate

- `onCreate`：
  - 初始化字数统计、评论侧栏
  - 持久化一次（建立“第一份草稿”）
  - nextTick 后回填媒体 URL，并计算表格浮层位置
- `onUpdate`：
  - 每次输入刷新统计/评论侧栏
  - `schedulePersist` 去抖保存（避免每个 keypress 都写 localStorage）
- `onSelectionUpdate`：
  - 选区变化更新表格浮层
  - 同步当前激活评论

---

## 5. 保存链路（为什么要 normalize + debounce）

### 5.1 persistContent 做了什么

1. `normalizeDocumentForStorage(editor.getJSON())`
  - 核心：媒体节点如果有 `sourceRef`，保存时将 `src` 替换为 `sourceRef`
  - 目的：`src` 可能是临时 URL（或解析后的可访问 URL），不能作为稳定存储
2. `localStorage.setItem(STORAGE_KEY, jsonString)`
3. 更新 metrics、触发 change 事件、更新保存状态

### 5.2 schedulePersist 为什么存在

编辑器输入是高频事件，如果每次都 `setItem` 会导致卡顿。`schedulePersist` 用 260ms 去抖实现：

- 连续输入期间只更新状态为 Saving...
- 停顿后再统一写入

---

## 6. Markdown 导入/导出链路

### 6.1 importMarkdown

`setContent(markdownText, { contentType: 'markdown' })` 后，还必须：

- 持久化一次（让刷新恢复）
- 回填媒体 URL（如果启用了 `mediaResolver`）
- 更新表格浮层与评论侧栏

### 6.2 exportMarkdown

优先走：

- `editor.storage.markdown.manager.serialize(serializableJson)`

原因：保证自定义扩展（Callout/Comment）按注册的 markdown 规则序列化，且避免之前出现过的 `this` 绑定问题。

然后检测降级：

- `detectMarkdownDowngrade` 发现 `localVideo/inlineMath` 时，追加 `<!-- markdown-downgraded: ... -->`

---

## 7. 媒体（图片/视频）插入与回填

### 7.1 uploadMedia 抽象层

优先走外部能力：

1. `mediaUploader(file, { type })` 拿到引用
2. `mediaResolver(sourceRef)` 解析成可访问 URL（如果需要）

兜底：

- 本地 `FileReader` 转 dataURL

最终返回：

- `sourceRef`：用于持久化（稳定引用）
- `displayUrl`：用于编辑器展示（可访问 URL）

### 7.2 回填（hydrateEditorMediaSources）

场景：

- 初始化加载 JSON（src=sourceRef）
- 或导入 markdown 后 src 需要解析

流程：

1. 遍历 JSON
2. 对 image/localVideo 调用 `mediaResolver`
3. 写回 `attrs.src`（保留 sourceRef）
4. changed 则 `setContent` 回写编辑器

---

## 8. 评论系统（MVP）如何工作

### 8.1 Comment mark vs 评论面板

- 正文里通过 `comment` mark 标注文本范围（包含 commentId/commentText/createdAt）
- 评论面板不维护独立表，直接从 doc 中聚合

### 8.2 侧栏数据来自哪里

`collectCommentItemsFromDoc(doc)`：

1. 遍历 doc 的文本节点
2. 找到带 comment mark 的文本
3. 按 commentId 聚合成一条侧栏项
4. 累积 ranges 用于定位与删除

### 8.3 addComment 的两种模式

1. 有选区：对选区 setComment（给文本打 mark）
2. 无选区但光标在 comment 内：updateAttributes（修改评论文本）

### 8.4 removeComment 为什么倒序删 ranges

删除 mark 会改变后续位置，如果从前往后删会导致 pos 失效。倒序（b.from - a.from）可以避免位置漂移。

---

## 9. 块拖拽（顶层 block 重排）

核心思想：只对“顶层 block”工作，避免对嵌套列表/表格内部结构做复杂拖拽。

流程：

1. 鼠标移动时定位当前 hover 的顶层 block，显示手柄
2. mousedown 开始拖拽，监听 mousemove/mouseup
3. mousemove 根据 Y 坐标计算插入点，显示指示线
4. mouseup 结束拖拽，将 doc.content 重排并 setContent 回写，再持久化

---

## 10. 表格浮层（行/列操作菜单）

核心是“根据当前选中单元格”计算浮层坐标：

1. `findActiveCellElement` 从 selection 解析出 td/th DOM
2. `findActiveTableElement` 找到 table DOM
3. `updateTableControls` 用 `getBoundingClientRect` 计算按钮/菜单位置并 clamp 到画布范围

菜单动作由 `runTableAction` 映射到 tiptap table 命令（addRow/deleteRow/addColumn...）。

---

## 11. 常见问题定位（速查）

1. 导出 markdown 报错
  - 优先看 `editor.storage.markdown.manager.serialize` 是否存在
  - 自定义扩展是否注册在 `extensions` 中
2. 刷新后媒体不显示
  - 检查持久化 JSON 是否保存了 `sourceRef`
  - 检查是否提供 `mediaResolver`，以及回填流程是否触发
3. 评论侧栏不更新
  - 检查 `onUpdate` 是否调用 `refreshCommentItems`
  - 检查 mark attrs 是否包含 `commentId`
4. 拖拽指示线位置不对
  - 检查 `getTopLevelBlocks()` 是否取到了正确的 DOM children
5. 表格菜单位置漂移
  - 检查 `editorCanvasRef.getBoundingClientRect()` 是否正确（例如容器滚动）

---

## 12. 推荐的后续拆分方向（如果你要继续瘦身这个文件）

不影响功能的“安全拆分”建议：

1. 将 toolbar 的按钮配置抽成数据结构（分组 + command handler）
2. 将 block drag 和 table overlay 抽成 composable（`useBlockDrag`, `useTableOverlay`）
3. 将评论面板抽成子组件（输入 props: commentItems/activeCommentId，输出事件 focus/remove）
4. 将样式拆为 `TiptapEditor.css`（保持 :deep 规则集中）
