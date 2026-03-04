# Toolbar 开发计划（移除顶部工具栏，切换 Notion 交互）

更新时间：2026-03-04  
适用项目：`my-tiptap-project-vue3`

---

## 0. 执行进展（2026-03-04）

| 阶段 | 状态 | 说明 |
|---|---|---|
| 阶段 A（功能并存） | 已完成（已验收） | 新增 Slash/Bubble/Block 菜单，顶部 Toolbar 仍保留，修复 Bubble 鼠标松开误关闭 |
| 阶段 B（默认切换） | 已完成（已验收） | 已移除页面顶部 `EditorToolbar` 入口，默认仅保留 `/`、Bubble、Block 菜单 |
| 阶段 C（清理） | 已完成（已验收） | 已删除 `EditorToolbar.vue`，清理旧入口代码路径 |

阶段 A 已实现项（代码侧）：

1. 新增 Slash 菜单与键盘导航基础能力（`/` 触发、筛选、回车执行）。
2. 新增划选浮动菜单（Bubble）用于内联样式/链接/评论/颜色。
3. 新增左侧块菜单触发按钮与块菜单（与现有拖拽并存）。
4. 顶部 `EditorToolbar` 保留，形成“并存期”回归对照。
5. 修复 Bubble 关闭策略：仅点击编辑器画布外才关闭，避免“松开鼠标即消失”。

---

## 1. 目标

将当前顶部 `Toolbar` 交互改为 Notion 风格，核心入口变为：

1. 输入 `/` 触发命令菜单（Slash Command）
2. 划选文本后出现浮动格式菜单（Bubble Menu）
3. 点击段落左侧拖拽图标触发块级操作菜单（Block Handle Menu）

同时保留现有 Agent 命令链路，不影响 `jump/select/get_visible_*` 等能力。

---

## 2. 当前问题

1. 顶部按钮密集，学习和操作成本高。
2. 编辑焦点和操作入口分离（视线来回跳）。
3. 移动端可用性差（按钮区拥挤）。

---

## 3. 改造范围

## 3.1 In Scope

本节不是“概念目标”，而是“当前真实能力迁移清单”。以下能力必须全部保留，不允许静默下线。

## 3.1.1 顶部 Toolbar 当前能力（需迁移）

1. Text：`Paragraph`、`Heading 1-6`
2. Inline Mark：`Bold`、`Italic`、`Underline`、`Strike`
3. Block：`Bullet List`、`Ordered List`、`Task List`、`Blockquote`、`Code Block`、`Horizontal Rule`、`Callout`
4. Link：`Set Link`、`Unset Link`
5. Align：`left`、`center`、`right`、`justify`
6. Mark：文本颜色（Default/Blue/Green/Orange/Red）、`Highlight`、`Comment`、`Clear`（清理 color/highlight）
7. Table：`Insert Table(3x3, header)`
8. Media：`Image`、`Video(localVideo)`、`Math(inlineMath)`
9. History：`Undo`、`Redo`、`Reset Content`

## 3.1.2 非 Toolbar 但已存在能力（不得回归）

1. Table 轴向菜单：`addRowBefore/addRowAfter/deleteRow/addColumnBefore/addColumnAfter/deleteColumn`
2. Table 扩展动作映射已存在：`mergeCells/splitCell/deleteTable`
3. Block Drag：顶层 block 拖拽重排
4. Comment Sidebar：评论聚合、定位、删除、激活态同步
5. More 菜单：`Import Markdown`、`Export Markdown`、`Readonly Toggle`
6. Agent 命令链路：`select/jump/get_visible_*` 等不受影响

## 3.1.3 新入口映射（必须逐项落地）

| 能力组 | 目标入口 | 说明 |
|---|---|---|
| Paragraph / Heading / List / Quote / Code / Rule / Callout / Table / Image / Video / Math | Slash Command | 作为主入口，支持检索与键盘选择 |
| Bold / Italic / Underline / Strike / Color / Highlight / Link / Comment / Clear | Bubble Menu | 仅在非空选区展示 |
| Block Insert / Block Type Convert / Duplicate / Delete / Drag | Block Handle Menu | 点击左侧图标展开，拖拽行为保留 |
| Undo / Redo | Bubble Menu + 快捷键 | 同时保留 `Cmd/Ctrl+Z` 与 `Shift+Cmd/Ctrl+Z` |
| Reset Content | Block Menu（二次确认） | 不再放顶部常驻按钮 |

## 3.1.4 迁移实施要求

1. 移除页面顶部 `EditorToolbar` 可视入口。
2. 命令实现优先复用现有 `useEditorDocumentActions` 与 editor chain。
3. 新增入口必须覆盖“3.1.1 全部能力”后，才允许清理旧 Toolbar 代码。
4. 每个能力点都要有“旧入口 -> 新入口”对照验收记录。

---

## 4. 交互方案

## 4.1 入口职责拆分（先统一规则）

1. Slash Command：负责“插入/转换块级结构”。
2. Bubble Menu：负责“选区内联样式和链接/评论”。
3. Block Handle Menu：负责“当前块管理、结构操作、表格快捷入口”。
4. 快捷键保底：`Undo/Redo` 优先走系统快捷键，不依赖菜单可见性。

## 4.2 Slash Command（`/`，块级主入口）

触发规则：

1. 光标在普通段落中输入 `/`（支持段首、段中检索）。
2. 组合输入法（IME）期间不弹出，compositionend 后再判断。
3. `Esc` 关闭，`↑/↓` 选择，`Enter` 执行，`Tab` 可确认。

菜单分组（对应 3.1.1 全量能力）：

1. Text：`Paragraph`、`Heading 1-6`
2. List：`Bullet`、`Number`、`Task`
3. Block：`Quote`、`Code Block`、`Divider`、`Callout`
4. Table：`Insert Table(3x3, header)`
5. Media：`Image`、`Video`、`Math`

执行后行为：

1. 替换当前 `/query` 文本，不残留 `/`。
2. 插入后光标落在新块可编辑位置。
3. 对上传型命令（Image/Video）直接触发现有上传流程。

## 4.3 Bubble Menu（划选后的内联菜单）

触发规则：

1. 选区非空且编辑器 focus。
2. 选中 comment mark 时仍可展示，但“Comment”按钮语义变为“编辑评论”。
3. 只在可编辑态显示（readonly 隐藏）。

一级动作（高频）：

1. `Bold`、`Italic`、`Underline`、`Strike`
2. `Set Link`、`Unset Link`
3. `Comment`
4. `Clear`（清理 color/highlight）

二级动作（下拉/面板）：

1. `Text Color`：Default/Blue/Green/Orange/Red
2. `Highlight`：当前默认色 + 后续可扩展色盘

说明：

1. `Align` 不放 Bubble（避免把段落级动作混入内联菜单）。
2. `Undo/Redo` 不放 Bubble 常驻按钮，走快捷键和块菜单二级入口。

## 4.4 Block Handle Menu（左侧图标菜单）

触发规则：

1. hover 当前顶层 block 显示手柄（沿用现有逻辑）。
2. 点击手柄打开菜单；拖拽手柄进入排序模式（沿用现有拖拽）。
3. 菜单打开时不影响表格轴向菜单与评论侧栏交互。

菜单结构：

1. Insert Below：
   - `Paragraph`、`Heading 1-6`
   - `Bullet/Number/Task`
   - `Quote`、`Code`、`Divider`、`Callout`
   - `Table`、`Image`、`Video`、`Math`
2. Turn Into（块类型转换）：
   - `Paragraph <-> Heading`
   - `Paragraph <-> List`
   - `Paragraph <-> Quote/Code`
3. Block Actions：
   - `Duplicate`、`Delete`
   - `Align Left/Center/Right/Justify`
4. Document Actions（二级确认）：
   - `Undo`、`Redo`
   - `Reset Content`（必须二次确认）

## 4.5 功能映射对照（防漏项）

1. `Paragraph/Heading 1-6`：Slash + Block Menu
2. `Bullet/Number/Task`：Slash + Block Menu
3. `Quote/Code/Rule/Callout`：Slash + Block Menu
4. `Set/Unset Link`：Bubble
5. `Bold/Italic/Underline/Strike`：Bubble
6. `Color/Highlight/Clear`：Bubble
7. `Comment`：Bubble（复用现有评论逻辑）
8. `Align left/center/right/justify`：Block Menu
9. `Insert Table`：Slash + Block Menu（表内编辑继续走现有 tableUi）
10. `Image/Video/Math`：Slash + Block Menu（复用现有媒体/数学插入）
11. `Undo/Redo`：快捷键 + Block Menu
12. `Reset`：Block Menu（确认弹窗）

---

## 5. 技术方案

## 5.1 组件与模块调整

1. `src/components/TiptapEditor.vue`
   - 移除 `EditorToolbar` 引用与模板区域
   - 挂载 Slash/Bubble/Block 菜单组件
2. `src/components/TiptapEditor/EditorToolbar.vue`
   - 阶段 C 已删除（不再作为可用入口）
3. 新增组件（建议）
   - `src/components/TiptapEditor/SlashCommandMenu.vue`
   - `src/components/TiptapEditor/BubbleFormatMenu.vue`
   - `src/components/TiptapEditor/BlockHandleMenu.vue`

## 5.2 复用与新增逻辑

1. 复用：
   - `useEditorDocumentActions.js`
   - `useEditorCommands.js`
   - `useEditorBlockDrag.js`
2. 新增：
   - `useSlashCommands.js`（命令列表、过滤、键盘导航）
   - Bubble/Block 菜单动作映射当前在 `TiptapEditor.vue` 内聚实现（后续可再拆 hook）

## 5.3 Tiptap 能力点

1. `@tiptap/vue-3` 的 `BubbleMenu`
2. 自定义插件处理 `/` 输入状态
3. 继续使用现有 extension（Comment/Callout/localVideo 等）

---

## 6. 分阶段实施

## 阶段 A：功能并存（低风险）

1. 新增 Slash/Bubble/Block 菜单
2. 顶部 Toolbar 先保留（用于回归对照）

验收：

1. 新菜单可完成常用格式与插入
2. 原 Toolbar 行为不受影响

## 阶段 B：默认切换

1. 默认隐藏顶部 Toolbar
2. 新交互作为唯一入口

验收：

1. 文档编辑全流程不依赖顶部 Toolbar
2. 移动端与桌面端可用
3. 划选后 Bubble 可持续可点击（不再 mouseup 即关闭）

## 阶段 C：清理

1. 删除废弃 toolbar 代码和样式
2. 更新文档与测试脚本

---

## 7. 验证方案

## 7.1 手工验收

1. `/` 可插入标题、列表、表格、媒体（阶段 A 必测）
2. 划选菜单可设置/清除样式与链接（阶段 A 必测）
3. 左侧块菜单可执行插入、转换、删除（阶段 A 必测）
4. 页面顶部不再显示 Toolbar，编辑流程仅依赖 `/`、Bubble、Block 菜单（阶段 B/C 必测）
5. Undo/Redo 正常
6. 评论与表格浮层不冲突

## 7.2 自动化与回归

1. `npm run lint`
2. `npm run test:unit`
3. `npm run build`
4. 补充命令链路脚本回归：
   - `test-agent-visible-range.sh`
   - `test-agent-visible-content.sh`

---

## 8. 风险与应对

1. `/` 输入与中文输入法冲突  
   - 仅在光标稳定后触发，监听 composition 事件
2. Bubble Menu 与评论点击冲突  
   - 增加优先级：评论点击优先，选区菜单延后展示
3. Block 菜单与拖拽行为冲突  
   - 区分 click 与 drag 阈值
4. 一次性删除 Toolbar 风险高  
   - 采用“并存 -> 切换 -> 清理”三阶段

---

## 9. 完成标准（DoD）

1. 顶部 Toolbar 不再作为默认交互入口。
2. 三类入口（`/`、划选、块图标）均可覆盖主要编辑动作。
3. Agent 指令链路通过回归验证。
4. 文档同步更新（命令手册 + 架构说明 + 故障排查）。
