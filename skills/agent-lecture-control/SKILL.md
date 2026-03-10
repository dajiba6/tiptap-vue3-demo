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
2. 连续推进推荐优先使用 `scroll_to_position`（不改变选区），按“已读 doc position”推进

---

## 5) 基础调用模板

## 5.1 提交命令

```bash
curl -sS -X POST "$BASE_URL" \
  -H 'Content-Type: application/json' \
  --data-binary '{"type":"get_visible_content","payload":{"includeMarkdown":true,"includeBlocks":true,"maxChars":4000}}'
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
   - `anchorAdvance = ceil(span * 1)`  // 让下一屏起点尽量落在“未看过区域”
   - `nextPos = min(current.maxPosition, current.to + anchorAdvance)`
5. 直接调 `scroll_to_position { pos: nextPos }` 滚到下一屏（可选传 `smooth/block/offset` 调整体验）
6. 重复步骤 1，直到无进展或到文档末尾
