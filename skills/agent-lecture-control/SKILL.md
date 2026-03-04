# agent-lecture-control

## 1) Skill 用途

这个 Skill 用于让 Agent 控制当前 Tiptap 编辑器进行“跳转 + 获取内容 + 连续讲解下一段”。

能力目标：

1. 按标题或关键字跳转到讲解起点
2. 获取当前视口对应的 Markdown 源码与块信息
3. 讲解后自动推进到下一段（复用现有跳转/滚动能力）

---

## 2) 依赖前提

1. 页面已打开编辑器，并且前端轮询链路正在运行
2. 服务端命令通道可访问：`/__shared-api/agent/command`
3. 执行端实现了本 Skill 使用的命令类型（见第 3 节）

默认 BASE_URL（本地）：

```bash
BASE_URL="http://localhost:8080/__shared-api/agent/command"
```

---

## 3) 自包含协议定义（不依赖项目文件）

统一命令对象：

```json
{
  "type": "command_type",
  "payload": {}
}
```

统一执行结果对象：

```json
{
  "ok": true,
  "code": "OK",
  "message": "",
  "data": {}
}
```

命令通道接口：

1. `POST {BASE_URL}`：提交命令
2. `GET {BASE_URL}/poll?clientId=<id>`：执行端拉取命令
3. `POST {BASE_URL}/result`：执行端回传结果
4. `GET {BASE_URL}/history?...`：查询历史与统计

---

## 4) 可直接复用的命令

1. `jump_heading`
2. `jump_text`
3. `get_visible_range`
4. `get_visible_content`
5. `select_range`
6. `scroll_to_selection`
7. `scroll_to_position`

说明：

1. 起始定位优先 `jump_heading` / `jump_text`（语义跳转）
2. 连续推进推荐优先使用 `scroll_to_position`（不改变选区），按“已读 doc position”推进；如需要兼容旧逻辑再用 `select_range + scroll_to_selection`

---

## 5) 基础调用模板

## 5.1 提交命令

```bash
curl -sS -X POST "$BASE_URL" \
  -H 'Content-Type: application/json' \
  --data-binary '{"type":"get_visible_content","payload":{"includeMarkdown":true,"includeBlocks":true,"maxChars":4000}}'
```

## 5.2 轮询取命令（前端执行端）

```bash
curl -sS "$BASE_URL/poll?clientId=web_client_xxx"
```

## 5.3 回执执行结果（前端执行端）

```bash
curl -sS -X POST "$BASE_URL/result" \
  -H 'Content-Type: application/json' \
  --data-binary '{"id":"cmd_xxx","clientId":"web_client_xxx","result":{"ok":true,"code":"OK","message":"","data":{}}}'
```

## 5.4 查询历史（Agent 侧）

```bash
curl -sS "$BASE_URL/history?limit=20&includeStats=1"
```

---

## 6) 推荐工作流（讲课模式）

## 6.1 初始化定位（可选）

二选一：

1. `jump_heading` 到章节标题
2. `jump_text` 到关键词位置

示例（按标题）：

```json
{
  "type": "jump_heading",
  "payload": {
    "text": "Week 3 Shared Demo Editor",
    "occurrence": 1,
    "smooth": true,
    "select": false
  }
}
```

## 6.2 每轮讲解循环

固定步骤：

1. 取可视范围：`get_visible_range`
2. 取可视内容：`get_visible_content`（建议 `includeMarkdown=true, includeBlocks=true`）
3. Agent 基于 `data.markdown` 和 `data.blocks` 生成讲解
4. 计算“下一屏锚点”（基于可视跨度）：
   - `span = max(1, current.to - current.from + 1)`
   - `anchorAdvance = ceil(span * 0.55)`  // 让下一屏起点尽量落在“未看过区域”
   - `nextPos = min(current.maxPosition, current.to + anchorAdvance)`
5. 直接调 `scroll_to_position { pos: nextPos }` 滚到下一屏（可选传 `smooth/block/offset` 调整体验）
6. 再次读取 `get_visible_range` 验证推进是否有效（用于防卡住判定）
7. 重复步骤 1，直到无进展或到文档末尾

---

## 7) 自动推进判定规则

停止条件（任一命中即停止）：

1. `visible=false`
2. `to >= maxPosition`
3. 连续 2 轮 `from/to` 不变（防止卡住）
4. `get_visible_content.charCount === 0` 且 `blocks.length === 0`

兜底策略：

1. 如果推进后新范围与旧范围重叠过大（如 `new.from <= old.to`），再追加一次推进：
   - `nextPos2 = min(maxPosition, old.to + span)`
   - 再执行一轮 `scroll_to_position { pos: nextPos2 }`
2. 如果推进后范围仍不变化，尝试 `jump_text` 到下一块 `blocks[i+1].text` 的前 12~24 字符
3. 兜底仍失败则终止循环并输出“已到可讲解末尾或滚动受限”

---

## 8) Agent 伪代码

```js
async function teachLoop(api) {
  let stagnantRounds = 0
  let lastRangeKey = ''
  let previousRange = null

  while (true) {
    const rangeRes = await api.exec({ type: 'get_visible_range', payload: {} })
    if (!rangeRes.ok || !rangeRes.data?.visible) break

    const { from, to, maxPosition } = rangeRes.data
    const rangeKey = `${from}-${to}`
    if (rangeKey === lastRangeKey) stagnantRounds += 1
    else stagnantRounds = 0
    lastRangeKey = rangeKey
    if (stagnantRounds >= 2) break

    const contentRes = await api.exec({
      type: 'get_visible_content',
      payload: { includeMarkdown: true, includeBlocks: true, maxChars: 4000 }
    })
    if (!contentRes.ok) break

    // 在这里执行讲解：优先使用 contentRes.data.markdown
    // speak(contentRes.data.markdown)

    if (to >= maxPosition) break

    const span = Math.max(1, to - from + 1)
    const anchorAdvance = Math.max(1, Math.ceil(span * 0.55))
    const nextPos = Math.min(maxPosition, to + anchorAdvance)
    await api.exec({
      type: 'scroll_to_position',
      payload: { pos: nextPos, smooth: true, block: 'center', offset: 108 }
    })

    const afterRes = await api.exec({ type: 'get_visible_range', payload: {} })
    if (afterRes.ok && afterRes.data?.visible && previousRange) {
      const overlapTooMuch = afterRes.data.from <= previousRange.to
      if (overlapTooMuch && to < maxPosition) {
        const nextPos2 = Math.min(maxPosition, to + span)
        await api.exec({
          type: 'scroll_to_position',
          payload: { pos: nextPos2, smooth: true, block: 'center', offset: 108 }
        })
      }
    }
    previousRange = { from, to }
  }
}
```

---

## 9) 给 Claude 的最小提示词模板

```text
Use skill "agent-lecture-control".
Goal: explain the current document screen by screen.
Steps:
1) Optionally jump to a heading or text.
2) Repeatedly call get_visible_range + get_visible_content.
3) Explain markdown content of current visible part.
4) Move to next segment by span-based anchor:
   span = to - from + 1
   nextPos = min(maxPosition, to + ceil(span * 0.55))
   then run scroll_to_position({ pos: nextPos }).
5) Stop when range no longer changes or reaches maxPosition.
Always prefer markdown as the teaching source.
```

---

## 10) 实施注意点

1. 当前场景优先讲 `markdown`，不要用 HTML 当讲稿源
2. `get_visible_content` 的 `maxChars` 不要太小，建议 2000~6000
3. 讲解时保留 `from/to`，便于后续追踪和重放
4. 讲解推进默认优先 `scroll_to_position`，避免改变用户选区/光标
5. 若必须使用旧链路，仍需避免 “一个命令里既选区又滚动 + 再额外滚动一次”，保持 `select_range` 与 `scroll_to_selection` 职责分离
