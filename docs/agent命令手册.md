# Agent 命令手册

更新时间：2026-03-04  
适用项目：`my-tiptap-project-vue3`

---

## 1. 手册目标

这份手册定义了 Agent 与编辑器交互的完整协议：

1. 浏览器侧命令执行入口（`window.editorAgent.execute`）
2. 服务端命令通道 API（submit/poll/result/history）
3. 每条命令的参数、返回值、错误行为
4. 可直接复制的调试与验收示例

---

## 2. 两种调用方式

### 2.1 浏览器本地调用（开发调试）

入口：

```js
window.editorAgent.execute(command)
```

支持命令列表：

```js
window.editorAgent.commands
```

### 2.2 通过后端命令队列调用（Agent 正式接入）

1. Agent 提交命令：`POST /__shared-api/agent/command`
2. 前端轮询拉取：`GET /__shared-api/agent/command/poll`
3. 前端执行并回执：`POST /__shared-api/agent/command/result`
4. 查询历史：`GET /__shared-api/agent/command/history`

---

## 3. 命令对象统一格式

```json
{
  "type": "jump_text",
  "payload": {
    "text": "shared across LAN users",
    "occurrence": 1,
    "smooth": true
  }
}
```

字段说明：

1. `type`：命令类型（小写下划线风格）
2. `payload`：命令参数对象（没有参数时传 `{}`）

---

## 4. 支持的命令（当前版本）

## 4.1 `select_range`

用途：按文档位置选中一段文本。

请求：

```json
{
  "type": "select_range",
  "payload": { "from": 10, "to": 30 }
}
```

返回（成功）：

```json
{
  "ok": true,
  "data": { "from": 10, "to": 30, "maxPosition": 520 }
}
```

说明：

1. `from/to` 会被规范化到有效范围。
2. 该命令只负责选区与聚焦，不负责滚动。

---

## 4.2 `scroll_to_selection`

用途：滚动到当前选区。

请求：

```json
{
  "type": "scroll_to_selection",
  "payload": {
    "smooth": true,
    "block": "center",
    "offset": 120
  }
}
```

参数：

1. `smooth`（可选）：是否平滑滚动，默认 `true`
2. `block`（可选）：目标在视口中的落点（`start|center|end`），默认 `center`
3. `offset`（可选）：滚动偏移量（像素），默认 `120`

返回（成功）：

```json
{
  "ok": true,
  "data": { "from": 10, "to": 30 }
}
```

---

## 4.2.1 `scroll_to_position`

用途：按文档位置直接滚动，不修改选区。

请求：

```json
{
  "type": "scroll_to_position",
  "payload": {
    "pos": 247,
    "smooth": true,
    "block": "center",
    "offset": 108
  }
}
```

参数：

1. `pos`（必填）：目标文档位置（也支持 `position` 字段名）
2. `smooth`（可选）：是否平滑滚动，默认 `true`
3. `block`（可选）：目标在视口中的落点（`start|center|end`），默认 `center`
4. `offset`（可选）：滚动偏移量（像素），默认 `120`

返回（成功）：

```json
{
  "ok": true,
  "data": {
    "pos": 247,
    "maxPosition": 554,
    "smooth": true,
    "block": "center",
    "offset": 108
  }
}
```

---

## 4.3 `jump_heading`

用途：按标题文本跳转。

请求：

```json
{
  "type": "jump_heading",
  "payload": {
    "text": "Week 3 Shared Demo Editor",
    "level": 1,
    "occurrence": 1,
    "smooth": true,
    "select": false
  }
}
```

参数：

1. `text`（必填）：标题文本
2. `level`（可选）：1-6
3. `occurrence`（可选）：第几个同名标题，默认 `1`
4. `smooth`（可选）：是否平滑滚动，默认 `true`
5. `select`（可选）：是否选中目标文本，默认 `true`；讲解模式建议传 `false`

返回（成功）：

```json
{
  "ok": true,
  "data": {
    "from": 2,
    "to": 28,
    "level": 1,
    "text": "Week 3 Shared Demo Editor",
    "occurrence": 1,
    "smooth": true,
    "select": false,
    "totalMatches": 1
  }
}
```

---

## 4.4 `jump_text`

用途：按普通文本关键字跳转。

请求：

```json
{
  "type": "jump_text",
  "payload": {
    "text": "demo",
    "occurrence": 2,
    "caseSensitive": false,
    "smooth": true,
    "select": false
  }
}
```

参数：

1. `text`（必填）：关键字
2. `occurrence`（可选）：命中序号，默认 `1`
3. `caseSensitive`（可选）：大小写敏感，默认 `false`
4. `smooth`（可选）：是否平滑滚动，默认 `true`
5. `select`（可选）：是否选中目标文本，默认 `true`

返回（成功）：

```json
{
  "ok": true,
  "data": {
    "from": 120,
    "to": 124,
    "snippet": "...demo...",
    "text": "demo",
    "occurrence": 2,
    "caseSensitive": false,
    "smooth": true,
    "select": false,
    "totalMatches": 6
  }
}
```

说明：

1. 当前实现基于 `doc.descendants` 扫描 text node。
2. 更适合语义导航，不建议让 Agent 直接硬编码 `from/to`。

---

## 4.5 `inspect_text_nodes`

用途：调试文档 text node 边界（定位 why 跳转行为）。

请求：

```json
{
  "type": "inspect_text_nodes",
  "payload": {
    "query": "demo",
    "caseSensitive": false,
    "limit": 20,
    "includeMarks": true
  }
}
```

参数：

1. `query`（可选）：过滤关键词
2. `caseSensitive`（可选）：默认 `false`
3. `limit`（可选）：默认 `100`，最大 `500`
4. `includeMarks`（可选）：默认 `true`

返回（成功）：

```json
{
  "ok": true,
  "data": {
    "total": 8,
    "returned": 8,
    "limit": 20,
    "query": "demo",
    "caseSensitive": false,
    "rows": [
      {
        "from": 56,
        "to": 60,
        "size": 4,
        "text": "demo",
        "marks": [{ "name": "comment", "attrs": {} }]
      }
    ]
  }
}
```

---

## 4.6 `focus_comment`

用途：按评论 ID 跳转到对应评论范围。

请求：

```json
{
  "type": "focus_comment",
  "payload": { "commentId": "c_xxx_xxx", "select": false, "smooth": true }
}
```

也支持：

```json
{
  "type": "focus_comment",
  "payload": { "id": "c_xxx_xxx" }
}
```

返回（成功）：

```json
{
  "ok": true,
  "data": { "commentId": "c_xxx_xxx", "from": 300, "to": 335, "select": false, "smooth": true }
}
```

参数补充：

1. `select`（可选）：是否高亮评论文本，默认 `true`
2. `smooth`（可选）：是否平滑滚动，默认 `true`

---

## 4.7 `get_visible_range`

用途：获取编辑器当前可见区域对应的文档位置范围（`from/to`）。

请求：

```json
{
  "type": "get_visible_range",
  "payload": {
    "visualize": true,
    "includeRects": true,
    "label": "visible-range-check",
    "visualDurationMs": 2500
  }
}
```

参数：

1. `visualize`（可选）：是否在页面上显示蓝色可视化框，默认 `false`
2. `includeRects`（可选）：是否返回 `editorRect/viewportRect/intersectionRect`，默认 `true`
3. `label`（可选）：可视化框标签文字
4. `visualDurationMs`（可选）：可视化框停留时长（毫秒）
5. `sampleX`（可选）：像素采样 X 坐标（高级调试）
6. `sampleXRatio`（可选）：按编辑器宽度比例采样 X（0-1）

返回（成功，命中可见区）：

```json
{
  "ok": true,
  "data": {
    "visible": true,
    "from": 34,
    "to": 108,
    "maxPosition": 520,
    "sampleX": 222,
    "source": "window",
    "editorRect": { "top": 70, "right": 906, "bottom": 1398, "left": 170, "width": 736, "height": 1328 },
    "viewportRect": { "top": 0, "right": 1512, "bottom": 847, "left": 0, "width": 1512, "height": 847 },
    "intersectionRect": { "top": 70, "right": 906, "bottom": 847, "left": 170, "width": 736, "height": 777 },
    "debug": {
      "topPoint": { "x": 222, "y": 71, "pos": 34 },
      "bottomPoint": { "x": 222, "y": 846, "pos": 108 }
    }
  }
}
```

返回（成功，但编辑器当前不可见）：

```json
{
  "ok": true,
  "data": {
    "visible": false,
    "from": null,
    "to": null
  }
}
```

---

## 4.8 `get_visible_content`

用途：获取当前可见范围对应的可讲解文本与块信息。

请求：

```json
{
  "type": "get_visible_content",
  "payload": {
    "includeMarkdown": true,
    "includeText": true,
    "includeBlocks": true,
    "maxChars": 1200
  }
}
```

参数：

1. `from`（可选）：起始文档位置
2. `to`（可选）：结束文档位置（`from/to` 要么都传，要么都不传）
3. `includeText`（可选）：是否返回拼接文本，默认 `false`
4. `includeBlocks`（可选）：是否返回块级结构，默认 `true`
5. `includeMarkdown`（可选）：是否返回可见块序列化后的 Markdown 源码，默认 `true`
6. `maxChars`（可选）：文本/markdown 最大长度，默认 `4000`
7. `maxBlocks`（可选）：块数量上限，默认 `120`
8. `maxBlockTextChars`（可选）：单块文本截断上限，默认 `240`

返回（成功，编辑器可见）：

```json
{
  "ok": true,
  "data": {
    "visible": true,
    "from": 2,
    "to": 115,
    "source": "visible_range",
    "charCount": 932,
    "truncated": false,
    "markdown": "# Week 2 Demo Editor\n\nThis editor supports ...",
    "text": "....",
    "blocks": [
      { "type": "heading", "from": 2, "to": 30, "size": 28, "text": "Week 2 Demo Editor", "level": 1 },
      { "type": "paragraph", "from": 31, "to": 115, "size": 84, "text": "This editor supports..." }
    ],
    "totalBlocks": 2,
    "blocksTruncated": false
  }
}
```

视频节点在 markdown 中使用自定义块语法：

```md
[[video:<url-encoded-sourceRef>|<url-encoded-title>|<url-encoded-mime>]]
```

例如：

```md
[[video:shared-media%3A%2F%2F1772506502160_6n9z1j4|%E3%80%90%E5%8D%A1%E5%8D%A1%E3%80%91agent-skills.mp4|video%2Fmp4]]
```

返回（成功，但当前不可见）：

```json
{
  "ok": true,
  "data": {
    "visible": false,
    "from": null,
    "to": null,
    "source": "visible_range",
    "charCount": 0,
    "truncated": false,
    "text": "",
    "blocks": []
  }
}
```

## 5. 执行层错误码（前端命令分发）

来自 `useAgentPolling.executeEditorCommand`：

1. `COMMAND_TYPE_REQUIRED`
2. `EDITOR_NOT_READY`
3. `UNSUPPORTED_EDITOR_METHOD`
4. `FOCUS_COMMENT_ID_REQUIRED`
5. `UNSUPPORTED_COMMAND_TYPE`
6. `COMMAND_EXECUTION_CRASH`

说明：

1. 编辑器内部命令失败通常返回 `{ ok: false, message: '...' }`。
2. 回执时若缺少 `code`，会自动归一：成功 `OK`，失败 `COMMAND_FAILED`。

---

## 6. 后端命令 API 规范

假设：`BASE_URL=http://localhost:<PORT>/__shared-api/agent/command`

## 6.1 提交命令

`POST ${BASE_URL}`

请求：

```json
{ "type": "jump_text", "payload": { "text": "demo" } }
```

响应：

```json
{ "ok": true, "id": "cmd_xxx", "status": "pending", "createdAt": 1772442000000 }
```

---

## 6.2 轮询拉取

`GET ${BASE_URL}/poll?clientId=web_xxx`

响应（有命令）：

```json
{
  "ok": true,
  "clientId": "web_xxx",
  "command": {
    "id": "cmd_xxx",
    "type": "jump_text",
    "payload": { "text": "demo" },
    "createdAt": 1772442000000,
    "claimedAt": 1772442000100
  }
}
```

响应（无命令）：

```json
{ "ok": true, "clientId": "web_xxx", "command": null }
```

---

## 6.3 回执结果

`POST ${BASE_URL}/result`

请求：

```json
{
  "id": "cmd_xxx",
  "clientId": "web_xxx",
  "result": {
    "ok": true,
    "code": "OK",
    "message": "",
    "data": { "from": 10, "to": 20 }
  }
}
```

响应：

```json
{ "ok": true, "id": "cmd_xxx", "status": "completed", "completedAt": 1772442000800 }
```

---

## 6.4 查询历史

`GET ${BASE_URL}/history?limit=20&status=failed&type=jump_text&includeStats=1`

参数：

1. `limit`：默认 `20`，最大 `200`
2. `status`：`pending|dispatched|completed|failed`
3. `type`：命令类型（白名单内）
4. `includeStats`：`1/true` 返回统计

响应：

```json
{
  "ok": true,
  "items": [],
  "summary": {
    "total": 0,
    "byStatus": { "pending": 0, "dispatched": 0, "completed": 0, "failed": 0 },
    "failedByMessage": {},
    "failedByCode": {}
  },
  "query": {
    "limit": 20,
    "status": "failed",
    "type": "jump_text",
    "includeStats": true
  }
}
```

---

## 7. 队列状态机

```text
pending -> dispatched -> completed
                       -> failed
```

补充：

1. `dispatched` 超过 30s 会被回收为 `pending`（避免命令丢失）。
2. 队列默认保留最近 500 条记录。

---

## 8. 快速验收示例

## 8.1 浏览器侧

```js
await window.editorAgent.execute({
  type: 'jump_text',
  payload: { text: 'shared across LAN users', occurrence: 1, smooth: true, select: false },
})
```

## 8.2 命令通道 E2E

```bash
./scripts/test-agent-polling.sh http://localhost:<PORT>
```

## 8.3 历史与失败统计

```bash
./scripts/test-agent-history.sh http://localhost:<PORT>
./scripts/test-agent-failure-stats.sh http://localhost:<PORT>
```

## 8.4 可见范围（含可视化）

最简（推荐，自动参数）：

```bash
./scripts/test-agent-visible-range.sh
```

指定服务地址：

```bash
./scripts/test-agent-visible-range.sh http://localhost:<PORT>
```

```bash
./scripts/test-agent-visible-range.sh http://localhost:<PORT> script_visible_range 1 30 1 visible-range-check 2500
```

说明：

1. 运行时需保持编辑器页面打开且前端轮询运行中。
2. 默认会开启可视化蓝框，便于肉眼验证“求交集区域”是否正确。
3. 只有需要覆盖默认行为时，才传完整参数（`clientId/visualize/timeout/includeRects/label/duration`）。

## 8.5 可见内容

最简（推荐，自动参数）：

```bash
./scripts/test-agent-visible-content.sh
```

指定服务地址：

```bash
./scripts/test-agent-visible-content.sh http://localhost:<PORT>
```

说明：

1. 该脚本会提交 `get_visible_content` 命令，并自动等待历史回执。
2. 默认会打印 `FULL_MARKDOWN` 区块，便于直接查看源码输出。
3. 默认校验：`visible` 字段存在；若 `visible=true`，则校验 `from/to` 和 `markdown/blocks` 结构。

---

## 9. 使用建议（给 Agent）

1. 优先使用语义命令（`jump_heading/jump_text/focus_comment`）。
2. `select_range` 作为执行层兜底，不建议模型直接硬编码坐标。
3. 大文档中建议先 `inspect_text_nodes`，再做精确跳转。
4. 对自动化调用，务必检查回执 `ok/code/message`。
