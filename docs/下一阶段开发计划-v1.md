# 下一阶段开发计划 v1（Agent 前端控制增强）

更新时间：2026-03-04  
适用项目：`my-tiptap-project-vue3`  
分支建议：`codex/agent-command-mvp`

---

## 1. 目标

本阶段目标是让 Agent 具备“可连续讲解”的最小闭环能力：

1. 知道当前屏幕展示了哪一段内容。
2. 读取当前可见内容用于讲解。
3. 讲解完成后计算下一段范围并滚动到位。
4. 滚动后再次确认“现在屏幕可见范围”。

---

## 2. 范围（In Scope）

本阶段只做以下 3 条命令能力，不扩展到摘要生成或自动讲稿：

1. `get_visible_content`
2. `get_next_teach_range`
3. `scroll_to_range_anchor`

不在本阶段范围内：

1. LLM 提示词策略优化
2. 讲稿自动拆分与缓存
3. 多编辑器实例并发调度

---

## 3. 命令设计（第一版协议）

## 3.1 `get_visible_content`

用途：读取“当前可见范围”对应的文本/块信息。

建议入参：

```json
{
  "type": "get_visible_content",
  "payload": {
    "from": 10,
    "to": 120,
    "includeText": true,
    "includeBlocks": true,
    "maxChars": 4000
  }
}
```

说明：

1. `from/to` 可选；不传时内部先调用可见范围计算逻辑（与 `get_visible_range` 对齐）。
2. `maxChars` 默认 `4000`，超出时截断并返回 `truncated=true`。

建议回参：

```json
{
  "ok": true,
  "data": {
    "visible": true,
    "from": 10,
    "to": 120,
    "text": "....",
    "blocks": [
      { "type": "heading", "from": 10, "to": 28, "text": "..." },
      { "type": "paragraph", "from": 29, "to": 120, "text": "..." }
    ],
    "charCount": 860,
    "truncated": false
  }
}
```

## 3.2 `get_next_teach_range`

用途：根据“当前讲解范围”推导“下一段讲解范围”。

建议入参：

```json
{
  "type": "get_next_teach_range",
  "payload": {
    "currentFrom": 10,
    "currentTo": 120,
    "mode": "block",
    "step": 1
  }
}
```

说明：

1. `mode` 先支持 `block`（按段/标题等块推进），后续再扩展 `heading`。
2. `step` 默认 `1`，表示向后推进 1 个逻辑段。

建议回参：

```json
{
  "ok": true,
  "data": {
    "from": 121,
    "to": 220,
    "anchorPos": 121,
    "mode": "block",
    "reason": "next-block"
  }
}
```

## 3.3 `scroll_to_range_anchor`

用途：按目标范围滚动，并返回滚动后可见范围用于闭环。

建议入参：

```json
{
  "type": "scroll_to_range_anchor",
  "payload": {
    "from": 121,
    "to": 220,
    "align": "center",
    "smooth": true,
    "offset": 108
  }
}
```

建议回参：

```json
{
  "ok": true,
  "data": {
    "anchorPos": 121,
    "align": "center",
    "visibleRangeAfterScroll": {
      "from": 118,
      "to": 238
    }
  }
}
```

---

## 4. 实现步骤

## 阶段 1：命令核心实现（`src/editor/useEditorCommands.js`）

1. 新增 `getVisibleContent(payload)`。
2. 新增 `getNextTeachRange(payload)`。
3. 新增 `scrollToRangeAnchor(payload)`。
4. 共用基础能力：范围标准化、节点遍历、块边界提取、滚动函数复用。

## 阶段 2：命令链路接入

1. `src/app/useAgentPolling.js` 新增分发分支。
2. `src/components/TiptapEditor.vue` 暴露 3 个方法。
3. `vue.config.js` 增加 3 个命令白名单。

## 阶段 3：验证脚本

新增脚本（最简默认参数优先）：

1. `scripts/test-agent-visible-content.sh`
2. `scripts/test-agent-next-range.sh`
3. `scripts/test-agent-scroll-anchor.sh`

---

## 5. 验证方式

## 5.1 自动脚本验证

按顺序执行：

```bash
./scripts/test-agent-visible-content.sh
./scripts/test-agent-next-range.sh
./scripts/test-agent-scroll-anchor.sh
```

通过标准：

1. 三个脚本均输出 `PASS`。
2. 失败时输出完整响应（含 `code/message/data`）。

## 5.2 回归验证

```bash
npm run lint
npm run test:unit
npm run build
```

通过标准：

1. `lint` 无 error。
2. 单测通过。
3. 构建成功（允许体积 warning）。

## 5.3 手工可视化验证

1. 页面保持打开并处于轮询状态。
2. 触发滚动命令后，画面确实滚到目标段落。
3. 滚动后查询可见内容，结果与屏幕一致。

---

## 6. 验收标准（DoD）

满足以下全部条件即视为本阶段完成：

1. Agent 可连续执行：`get_visible_content -> get_next_teach_range -> scroll_to_range_anchor -> get_visible_content`。
2. 三个新增脚本全部通过。
3. 命令历史中可看到 3 类新命令的完成记录。
4. `docs/agent命令手册.md` 同步更新了入参、回参和最简验收命令。

---

## 7. 风险与应对

1. 风险：不同字号/缩放下块边界定位不稳定。  
   应对：统一用 ProseMirror `pos` 边界计算，不依赖纯像素切割。

2. 风险：超长可见内容导致返回过大。  
   应对：`maxChars` 截断 + `truncated` 标记。

3. 风险：滚动后动画未结束就回读可见范围。  
   应对：滚动后短延时（如 120-200ms）再读取，或支持 `waitForScrollMs`。

---

## 8. 里程碑

1. M1：三条命令本地调用可用（浏览器 `window.editorAgent.execute`）。
2. M2：命令通道可用（submit/poll/result/history 全链路）。
3. M3：脚本 + 文档 + 回归全部通过并可验收。
