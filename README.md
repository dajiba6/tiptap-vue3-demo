# Tiptap Markdown Editor Demo (Vue 3)

基于 `Vue 3 + Tiptap` 的本地共享编辑器 Demo，当前版本已切换为 Notion 风格交互（`/`、划选 Bubble、块手柄菜单），并内置 Agent 命令通道。

---

## 1. 当前能力

1. Markdown 导入/导出（含自定义节点序列化）
2. 评论（comment mark）与侧栏联动
3. 图片/视频上传与媒体引用回填
4. 表格、任务列表、Callout、数学公式
5. 本地共享文档存储（开发期）
6. Agent 命令控制链路（submit -> poll -> execute -> result -> history）
7. 可见范围与可见内容提取（用于讲解/导航）

---

## 2. 交互模式（已更新）

1. Slash Command：输入 `/` 插入或转换块
2. Bubble Menu：划选后做内联样式/链接/评论
3. Block Handle Menu：块级插入、转换、对齐、删除等

> 顶部 Toolbar 旧入口已清理，不再作为默认交互。

---

## 3. 技术栈

1. 前端：`Vue 3`, `@tiptap/vue-3`, `@tiptap/*`
2. Markdown：`@tiptap/markdown`
3. 数学公式：`@aarkue/tiptap-math-extension`, `katex`
4. 开发服务：`Vue CLI devServer` + 本地中间件 API（`vue.config.js`）
5. 测试：`Jest`（`vue-cli-plugin-unit-jest`）

---

## 4. 快速开始

## 4.1 安装依赖

```bash
npm install
```

## 4.2 启动开发环境

```bash
npm run serve
```

## 4.3 代码质量与构建

```bash
npm run lint
npm run build
```

## 4.4 单元测试

```bash
npm run test:unit
```

---

## 5. 目录结构

```text
src/
  app/                  # 页面编排层（共享文档、App 壳、Agent 轮询）
  api/                  # API 封装层（sharedApi / agentApi）
  components/           # 组件层（TiptapEditor + 菜单/画布子组件）
  editor/               # 编辑器领域逻辑（命令、评论、媒体、拖拽等）
  extensions/           # Tiptap 自定义扩展（Callout / Comment）
  styles/

scripts/                # 手工验证脚本（history/状态流转/可见范围/可见内容）
skills/                 # 可复用技能说明（当前含 agent-lecture-control）
.shared-data/           # 开发期本地持久化数据

docs/                   # 项目文档
tests/unit/             # Jest 单元测试
```

---

## 6. Agent 命令通道（开发期）

API：

1. `POST /__shared-api/agent/command`
2. `GET /__shared-api/agent/command/poll`
3. `POST /__shared-api/agent/command/result`
4. `GET /__shared-api/agent/command/history`

浏览器内调试：

```js
await window.editorAgent.execute({
  type: 'jump_text',
  payload: { text: 'shared across LAN users', occurrence: 1, smooth: true }
})
```

当前命令重点：

1. 跳转：`jump_heading` / `jump_text` / `select_range`
2. 可见数据：`get_visible_range` / `get_visible_content`
3. 讲解推进可复用：`select_range(to+1,to+1)` + `scroll_to_selection`

---

## 7. 验证脚本

```bash
./scripts/test-agent-polling.sh http://localhost:8080
./scripts/test-agent-history.sh http://localhost:8080 20
./scripts/test-agent-visible-range.sh http://localhost:8080
./scripts/test-agent-visible-content.sh http://localhost:8080
./scripts/test-agent-state-flow.sh http://localhost:8080 script_state_flow
./scripts/test-agent-failure-stats.sh http://localhost:8080 script_failure_stats SIMULATED_FAILURE "simulated failure for stats"
```

---

## 8. 文档导航

1. [代码框架流程介绍手册](./docs/代码框架流程介绍手册-v1.md)
2. [架构总览](./docs/架构总览-v1.md)
3. [Agent 命令手册](./docs/agent命令手册.md)
4. [故障排查手册](./docs/故障排查手册-v1.md)
5. [Toolbar 开发计划（已完成）](./docs/archive/toolbar开发计划-已完成.md)
6. [重构方案（归档）](./docs/archive/重构方案-v1.md)
7. [Agent 接入开发文档（归档）](./docs/archive/agent接入开发文档-v1.md)
8. [Agent 讲解控制 Skill](./skills/agent-lecture-control/SKILL.md)

---

## 9. 开发约定

1. 功能改动后至少执行：`npm run lint`、`npm run build`
2. 涉及命令链路改动需同步脚本验证
3. 文档与代码必须同轮更新

