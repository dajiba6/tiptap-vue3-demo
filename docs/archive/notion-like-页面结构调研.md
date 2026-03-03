# Notion-like 页面结构调研（用于 Demo 落地）

更新时间：2026-02-27  
适用项目：`my-tiptap-project-vue3`

## 1. 目标

把“Notion-like”拆成可实现、可验收的页面结构与交互规格，重点覆盖：

- 页面结构：顶栏（Topbar）+ 主内容区（Page）。
- 主内容区结构：页面标题区 + 编辑器内容区。
- 视觉节奏：留白、字体层级、按钮与控件的“低干扰”表现。

## 2. 结构拆解（信息架构）

### 2.1 顶栏（Topbar）

Notion 风格的顶栏更像“弱存在的应用栏”，核心特点：

- 低噪声：默认不抢内容注意力。
- 信息轻量：主要承载“当前位置/页面名/状态/少量动作”。
- 动作收纳：多数操作用 icon button + overflow menu 收起，少用大按钮。

建议 Demo 顶栏信息结构（从左到右）：

- Left：面包屑（Workspace / 当前页面）
- Right：保存状态（Saved/Saving/Error）+ More（kebab：导入/导出/复制链接等动作收纳在这里）+ 只读/编辑模式切换（可选）

不建议在 Demo 顶栏里做的事（会破坏 Notion-like 的“弱控件感”）：

- 大块的彩色 CTA 按钮（除非你要模拟 Share，但也应弱化成轻按钮/菜单项）
- 多行的说明文字/提示条常驻

### 2.2 主内容区（Page）

Notion 的页面内容区是“文档中心列”，核心特点：

- 中心列：内容有最大宽度（一般不会无限铺满）。
- 大标题：标题占据强视觉权重；正文是稳定的 16px 左右阅读字号。
- 左侧留白：为块级控件（插入/拖拽手柄）预留感知空间，即使本期不做拖拽，也建议保留“左侧 gutter”结构，未来扩展成本更低。

建议 Demo 主内容区结构：

- PageContainer（负责居中、最大宽度、左右 padding）
  - PageHeader（标题区）
    - PageCover（预留：封面区域，占位即可）
    - PageIcon（预留：页面 icon 占位，可与 cover 形成叠层）
    - PageMeta（可选：tag/路径/状态，弱化显示）
    - PageTitle（可编辑标题输入/显示）
  - PageBody（内容区）
    - EditorChrome（弱化容器边框，让编辑器看起来像“页面内容的一部分”，不是一张卡片）
      - Editor（Tiptap 内容）

## 3. 建议尺寸与排版节奏（可直接落 CSS 变量）

> 这些不是“必须和 Notion 完全一致”的像素级复刻；目标是形成稳定、克制的排版节奏。

- Topbar
  - 高度：46-48px
  - 样式：`position: sticky; top: 0;`，底边线 1px（低对比）
  - 背景：白底或接近白，hover 才出现明显反馈
- PageContainer
  - 最大宽度：`900px`（当前项目已采用）
  - 页面上下 padding：桌面端 48-64px，移动端 24-32px
  - 左右 padding：桌面端 20-32px，移动端 14-16px
- Typography
  - 标题（H1）：40px（移动端 32px），font-weight 700，line-height 1.2
  - 正文：16px，line-height 1.6-1.7
  - 次要信息：12-13px，灰度更浅
- Gutter（可选但推荐）
  - 左侧预留 32-44px 的“空白/吸附区”（本期不做 drag handle 也可以先占位）
- Cover/Icon（本期“预留”即可）
  - Cover 高度：建议 160-240px（桌面端）/ 120-180px（移动端）
  - Icon 尺寸：建议 56-72px，位于标题区左侧并可与 cover 底部产生覆盖效果（z-index 叠层）

## 4. 交互细节（Notion-like 关键点）

- 顶栏按钮：默认是“文字/图标 + 轻背景”，hover 才明显
- 保存状态：更像“状态文字/小胶囊”而不是 Toast 常驻
- 内容区容器：尽量不要明显卡片边框，避免“表单感”
- 移动端：顶栏动作收进 More；标题缩小；左右 padding 收紧

## 4.1 块级控件与拖拽（Drag Handle）

Notion 的“块”体验来自两件事：块级 hover 控件 + 可拖拽排序。

建议 Demo 最小实现（与需求对齐：文本块、图片块可拖拽移动）：

- 显示时机：鼠标 hover 到某一行/某一块时，在块左侧 gutter 显示 drag handle（6 点图标）。
- 拖拽行为：按住 drag handle 拖动，可在块之间重排（拖动指示线/占位符明显但低干扰）。
- 适用块：至少 `paragraph` 与 `image`；如果实现为“通用 block handle”，可自然覆盖 heading/list/blockquote 等。
- 可用性要求：拖拽失败不影响编辑；拖拽后文档 JSON 结构正确并可持久化/刷新回显。

## 5. 对当前项目的落地建议（最小改动路径）

当前 `src/App.vue` 已具备基础骨架（Topbar + PageContainer + PageTitle）。

建议按以下顺序细化：

1. Topbar：补齐右侧“保存状态 + More（导入/导出等动作收纳）”信息结构（可先做占位交互）。
2. PageHeader：预留 Cover/Icon 的布局骨架，并把 PageTitle 改成“可编辑标题”（至少一个输入框/可点击进入编辑）。
3. EditorChrome：弱化 `TiptapEditor` 的外框，让其融入页面（边框/圆角/背景统一由 Page 负责）。
4. Gutter 与 Drag Handle：在 PageBody 左侧保留 gutter，并在 hover 时显示 drag handle（先支持 paragraph，后续覆盖 image 等节点）。

## 6. 验收清单（用于 M1 DoD）

- 顶栏 sticky，滚动时保持可见且不抢内容
- 主内容区居中且有最大宽度，移动端不溢出
- 大标题 + 正文排版节奏稳定（行高/段落间距一致）
- 按钮与 hover 反馈克制（弱边框/弱背景/低饱和）
- Cover/Icon 已预留骨架，不影响正文排版与滚动
