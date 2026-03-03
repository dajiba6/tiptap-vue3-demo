# Tiptap Demo Known Issues

更新时间：2026-02-27
适用项目：`my-tiptap-project-vue3`

## 1. Markdown 导出降级（已实现提示）

- `localVideo` 与 `inlineMath` 在导出 Markdown 时无法完整无损表达。
- 当前策略：
  - 正常导出 Markdown 文本；
  - 若文档含上述节点，会在末尾附加注释 `<!-- markdown-downgraded: ... -->`；
  - 顶栏保存状态会提示 `Markdown downgraded nodes: ...`。

## 2. 媒体存储模型（引用化）

- 文档 JSON 主体只保存媒体引用（`sourceRef`），不保存大体积 dataURL。
- 当前 Demo 参考实现：
  - 上传：`mediaUploader(file, { type })` 返回 `reference/url`；
  - 渲染：`mediaResolver(reference)` 返回可展示 URL（例如 `blob:` URL）。
- 默认页面实现使用 IndexedDB 存 Blob，并通过 `media-ref://...` 引用加载。

## 3. 媒体容量与浏览器限制

- 即便上传限制放宽（例如 100MB），浏览器端处理大文件仍可能受设备内存、解码能力和存储配额影响。
- 若 IndexedDB 不可用或写入失败，媒体上传会失败并提示错误。

## 4. 后续产品化建议

- 生产环境应使用后端对象存储（S3/OSS/COS）并在文档中仅保存永久 URL/资源 ID。
- 导出 Markdown 时可补充“资源映射清单”（如 JSON sidecar）承载视频/公式等富节点信息。

## 5. 块拖拽当前范围

- 当前 Drag Handle 对顶层块生效（如段落、标题、图片、视频、表格等）。
- 列表内部条目、表格单元格内部内容不在本期拖拽重排范围内。

## 6. 局域网共享模式（开发服务）

- 当前“多人看同一内容”基于 `vue-cli` 开发服务内置 API（`/__shared-api/*`）实现。
- 共享数据落盘目录：`my-tiptap-project-vue3/.shared-data/`（含文档 JSON 与媒体文件）。
- 该模式依赖 `npm run serve`；若改为纯静态 `dist` 托管，需要额外后端接口承接保存与媒体访问。
