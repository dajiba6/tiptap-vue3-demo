# Tiptap 开源功能全量清单（含中文介绍）

更新时间：2026-02-27  
适用版本：Tiptap v3（官网当前文档）

## 1. 说明

- 本文只列 **开源可用** 功能（可通过公开 npm 包安装）。
- 已排除非开源/付费能力：`AI Generation`、`AI Toolkit`、`Comments`、`Import`、`Export`、`Pages`、`Snapshot`、`Snapshot Compare`、`Server AI Toolkit`。
- “是否适合基础工具栏”列是给你做功能选择用的。

## 2. Nodes（内容块）

| 功能 | 作用（中文） | 是否适合基础工具栏 | 官方文档 |
| --- | --- | --- | --- |
| Audio | 插入并渲染音频播放器节点（`<audio>`）。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/audio |
| Blockquote | 引用块，用于表示引用内容。 | 是 | https://tiptap.dev/docs/editor/extensions/nodes/blockquote |
| Bullet List | 无序列表（项目符号列表）。 | 是 | https://tiptap.dev/docs/editor/extensions/nodes/bullet-list |
| Code Block | 代码块（多行代码展示）。 | 是 | https://tiptap.dev/docs/editor/extensions/nodes/code-block |
| CodeBlock Lowlight | 带语法高亮的代码块。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/code-block-lowlight |
| Details | 折叠容器节点（类似 `<details>`）。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/details |
| Details Content | 折叠容器内容区节点。 | 否（配套节点） | https://tiptap.dev/docs/editor/extensions/nodes/details-content |
| Details Summary | 折叠容器标题区节点。 | 否（配套节点） | https://tiptap.dev/docs/editor/extensions/nodes/details-summary |
| Document | 文档根节点（所有内容的顶层结构）。 | 否（底层结构） | https://tiptap.dev/docs/editor/extensions/nodes/document |
| Emoji | 插入 emoji 节点/表情语义支持。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/emoji |
| Hard Break | 软换行（不新建段落的换行）。 | 否（快捷键为主） | https://tiptap.dev/docs/editor/extensions/nodes/hard-break |
| Heading | 标题节点（H1-H6）。 | 是 | https://tiptap.dev/docs/editor/extensions/nodes/heading |
| Horizontal Rule | 分割线节点（`---`）。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/horizontal-rule |
| Image | 图片节点（展示与属性控制）。 | 是（后续） | https://tiptap.dev/docs/editor/extensions/nodes/image |
| List Item | 列表项节点（有序/无序列表内部项）。 | 否（配套节点） | https://tiptap.dev/docs/editor/extensions/nodes/list-item |
| Mention | @提及节点，支持候选列表。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/mention |
| Ordered List | 有序列表。 | 是 | https://tiptap.dev/docs/editor/extensions/nodes/ordered-list |
| Paragraph | 段落节点。 | 否（默认内容块） | https://tiptap.dev/docs/editor/extensions/nodes/paragraph |
| Table | 表格节点。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/table |
| Table Cell | 表格单元格节点。 | 否（配套节点） | https://tiptap.dev/docs/editor/extensions/nodes/table-cell |
| Table Header | 表头单元格节点。 | 否（配套节点） | https://tiptap.dev/docs/editor/extensions/nodes/table-header |
| Table Row | 表格行节点。 | 否（配套节点） | https://tiptap.dev/docs/editor/extensions/nodes/table-row |
| Task Item | 任务项（待办列表中的单项）。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/task-item |
| Task List | 任务列表（可勾选列表）。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/task-list |
| Text | 文本节点（最基础文本载体）。 | 否（底层结构） | https://tiptap.dev/docs/editor/extensions/nodes/text |
| Twitch | Twitch 视频嵌入节点。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/twitch |
| Youtube | YouTube 视频嵌入节点。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/youtube |
| Mathematics | 数学公式节点（数学表达式渲染）。 | 可选 | https://tiptap.dev/docs/editor/extensions/nodes/mathematics |

## 3. Marks（行内样式）

| 功能 | 作用（中文） | 是否适合基础工具栏 | 官方文档 |
| --- | --- | --- | --- |
| Bold | 粗体。 | 是 | https://tiptap.dev/docs/editor/extensions/marks/bold |
| Code | 行内代码。 | 可选 | https://tiptap.dev/docs/editor/extensions/marks/code |
| Highlight | 高亮文本（背景标记）。 | 可选 | https://tiptap.dev/docs/editor/extensions/marks/highlight |
| Italic | 斜体。 | 是 | https://tiptap.dev/docs/editor/extensions/marks/italic |
| Link | 超链接。 | 是 | https://tiptap.dev/docs/editor/extensions/marks/link |
| Strike | 删除线。 | 可选 | https://tiptap.dev/docs/editor/extensions/marks/strike |
| Subscript | 下标。 | 可选 | https://tiptap.dev/docs/editor/extensions/marks/subscript |
| Superscript | 上标。 | 可选 | https://tiptap.dev/docs/editor/extensions/marks/superscript |
| Text Style | 文本样式承载层（配合颜色/字体等扩展）。 | 否（基础依赖） | https://tiptap.dev/docs/editor/extensions/marks/text-style |
| Underline | 下划线。 | 可选 | https://tiptap.dev/docs/editor/extensions/marks/underline |

## 4. Functionality（行为与编辑能力）

| 功能 | 作用（中文） | 是否适合基础工具栏 | 官方文档 |
| --- | --- | --- | --- |
| Background Color | 设置文本背景色（依赖 TextStyle）。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/background-color |
| Bubble Menu | 文本选区浮动菜单。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/bubble-menu |
| Character Count | 字数/字符统计。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/character-count |
| Collaboration | 基于 Yjs 的多人协同编辑。 | 否（架构能力） | https://tiptap.dev/docs/editor/extensions/functionality/collaboration |
| Collaboration Caret | 协同编辑时显示他人光标与选区。 | 否（协同配套） | https://tiptap.dev/docs/editor/extensions/functionality/collaboration-caret |
| Color | 设置文本颜色（依赖 TextStyle）。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/color |
| Drag Handle | 块级拖拽手柄能力。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/drag-handle |
| Drag Handle React | React 版拖拽手柄实现。 | 否（框架配套） | https://tiptap.dev/docs/editor/extensions/functionality/drag-handle-react |
| Drag Handle Vue | Vue 版拖拽手柄实现。 | 可选（你可用） | https://tiptap.dev/docs/editor/extensions/functionality/drag-handle-vue |
| Dropcursor | 拖拽插入时显示落点光标。 | 否（增强体验） | https://tiptap.dev/docs/editor/extensions/functionality/dropcursor |
| File Handler | 处理粘贴/拖拽文件事件（上传入口）。 | 可选（图片/视频必备） | https://tiptap.dev/docs/editor/extensions/functionality/filehandler |
| Floating Menu | 光标所在行的悬浮菜单（类似 slash 前置入口）。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/floatingmenu |
| Focus | 焦点段落高亮，非焦点内容弱化。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/focus |
| Font Family | 字体族设置。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/fontfamily |
| Font Size | 字号设置。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/fontsize |
| Gapcursor | 块与块之间可落光标（提升可编辑性）。 | 否（底层增强） | https://tiptap.dev/docs/editor/extensions/functionality/gapcursor |
| Invisible Characters | 显示不可见字符（空格/换行等调试用途）。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/invisiblecharacters |
| Line Height | 行高设置。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/line-height |
| List Keymap | 增强列表键盘行为（回车/退格等）。 | 否（底层增强） | https://tiptap.dev/docs/editor/extensions/functionality/listkeymap |
| ListKit | 列表能力组合包。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/list-kit |
| Placeholder | 空文档占位提示。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/placeholder |
| Selection | 选区相关状态/表现增强。 | 否（底层增强） | https://tiptap.dev/docs/editor/extensions/functionality/selection |
| StarterKit | 常用基础扩展组合包（快速起步）。 | 是（默认必选） | https://tiptap.dev/docs/editor/extensions/functionality/starterkit |
| Table of contents | 自动生成目录（TOC）数据。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/table-of-contents |
| TableKit | 表格能力组合包。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/table-kit |
| Text Align | 文本对齐（左中右两端）。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/textalign |
| TextStyleKit | 文本样式能力组合包（颜色/字体等）。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/text-style-kit |
| Trailing Node | 自动保证文末有可编辑节点。 | 否（底层增强） | https://tiptap.dev/docs/editor/extensions/functionality/trailing-node |
| Typography | 自动排版替换（引号、符号等）。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/typography |
| Undo/Redo | 撤销与重做能力。 | 是 | https://tiptap.dev/docs/editor/extensions/functionality/undo-redo |
| UniqueID | 为节点生成稳定唯一 ID。 | 可选 | https://tiptap.dev/docs/editor/extensions/functionality/uniqueid |

## 5. Markdown（开源，Beta）

| 功能 | 作用（中文） | 是否适合当前项目 | 官方文档 |
| --- | --- | --- | --- |
| Markdown (`@tiptap/markdown`) | 支持 Markdown 与 Tiptap JSON 的解析和序列化。 | 是（你的项目推荐） | https://tiptap.dev/docs/editor/markdown |

## 6. 推荐你下一步优先选的工具栏能力

- 第一批（最实用）：`Bold`、`Italic`、`Link`、`Heading`、`Bullet List`、`Ordered List`、`Code Block`、`Undo/Redo`、`Placeholder`。
- 第二批（文档型增强）：`Underline`、`Strike`、`Blockquote`、`Horizontal Rule`、`Text Align`、`Table`。
- 第三批（媒体与进阶）：`Image`、`File Handler`、`Task List`、`Character Count`、`Table of contents`、`Markdown`。

## 7. 参考来源

- Extensions 总览：https://tiptap.dev/docs/editor/extensions/overview
- Markdown 文档：https://tiptap.dev/docs/editor/markdown
- Pricing（用于识别付费能力）：https://tiptap.dev/pricing

