# F001 · UX/UI 交互模型重整

## 背景

Dotty 当前已经具备 Project、Board、Canvas、卡片、连接线、分享等核心能力，但部分交互语义仍不够稳定：

- Project 既像目录，也像默认 Board 的入口。
- Sidebar 中 Project 与 Board 的层级关系不够直观。
- Board 卡片可以进入 linked board，但嵌套路径没有完整表达。
- Board 卡片存在双击打开、工具栏打开、Open 文案提示等多种入口，行为不够统一。
- Column 目前只是视觉卡片，不是真正的容器，Note / Todo 无法放入 Column。

这些问题会影响用户对“信息如何组织、内容如何进入下一层、卡片如何归类”的理解，应在实时协作、评论、模板等扩展功能前先统一。

## 目标

1. 明确 Project / Board / Column 三类对象的产品语义。
2. 让 Sidebar 的层级结构更符合用户预期。
3. 让 Board 嵌套与跳转行为一致、可预测、可返回。
4. 让 Column 成为可承载 Note / Todo 的容器。
5. 为后续 Trash、搜索、协作、模板功能提供稳定的信息架构基础。

## 非目标

- 本阶段不实现实时协作。
- 本阶段不实现完整权限体系。
- 本阶段不实现评论、通知、历史版本。
- 本阶段不重新设计整体视觉主题。
- 本阶段不处理移动端完整适配，只保证窄屏没有明显遮挡或不可用交互。

## 用户故事

### Project / Board

- 作为用户，我希望 Project 是清晰的目录容器，用来组织多个 Board 和子 Project。
- 作为用户，我希望点击 Project 时能看到它下面有哪些 Board，而不是被自动带进一个隐式默认 Board。
- 作为用户，我希望可以新建、重命名、删除 Board，并清楚知道它属于哪个 Project。
- 作为用户，我希望可以调整 Project / Board 的层级和排序，让资料结构符合我的项目思路。

### Board 嵌套

- 作为用户，我希望在 Board 内创建一个 Board 卡片，并进入这个子 Board 继续整理内容。
- 作为用户，我希望进入子 Board 后，能通过面包屑知道自己所在路径。
- 作为用户，我希望 Board 的打开入口明确，不会因为单击选中或编辑文字时误跳转。

### Column 容器

- 作为用户，我希望可以把 Note 或 Todo 放入 Column，用 Column 表示一组内容。
- 作为用户，我希望可以在 Column 内排序、拖出、继续编辑卡片。
- 作为用户，我希望拖入 Column 时能看到明确的投放区域和占位反馈。

## 产品语义

| 对象 | 语义 | 主要行为 |
|------|------|----------|
| Workspace | 顶层工作空间 | 管理成员、设置、所有项目 |
| Project | 目录容器 | 组织子 Project 和 Board，不直接承载卡片 |
| Board | 创作空间 | 承载 Canvas、卡片、连接线，可被嵌套 |
| Board Card | Board 的入口卡片 | 代表并链接到另一个 Board |
| Column | Canvas 内的卡片容器 | 承载 Note / Todo 等内容卡片 |
| Note / Todo | 内容卡片 | 可独立存在，也可放入 Column |

## 交互原则

- 单击优先用于选中、聚焦或展开，不触发不可逆或大幅跳转。
- 进入下一层空间使用明确动作：双击、Open 按钮、Enter 快捷键或面包屑。
- 拖拽操作必须有投放反馈：目标高亮、占位线、不可投放反馈。
- 容器内外的卡片编辑能力尽量一致，避免用户进入 Column 后失去已有能力。
- Sidebar、Board Card、面包屑中的导航规则保持一致。

## 范围

### P1 范围

- 重整 Sidebar 中 Project / Board 的展示和点击行为。
- 取消“点击 Project 自动创建/进入默认 Board”的隐式行为。
- 明确 Board 的创建入口和空 Project 状态。
- 统一 Board Card 打开行为。
- 支持 Board 嵌套路径展示。
- Column 支持 Note / Todo 拖入、拖出、排序。
- 补齐关键空状态和错误状态。

### P2 范围

- Project / Board 拖拽排序与调整层级。
- Column 内容的批量选择、批量移动。
- Board Card 显示 linked board 的卡片数量、更新时间。
- 更完整的窄屏布局优化。

## 验收标准

- 点击 Project 不会自动创建 Board，也不会隐式跳转到 Board。
- Project 展开后可以清楚看到子 Project 和 Boards。
- 创建新 Board 后，用户能明确进入该 Board。
- Board Card 的单击、双击、Open 按钮行为一致且可预测。
- 进入嵌套 Board 后，面包屑显示完整路径并支持返回上层。
- Note / Todo 可拖入 Column，Column 内可排序，也可拖回画布。
- 拖拽到 Column 时有明确视觉反馈。
- API 失败、保存失败、加载失败至少有基础可见反馈。
- `npx tsc --noEmit` 通过。

## 风险

- Project / Board 语义调整会影响现有数据和用户习惯。
- Column 容器化可能需要扩展 card 数据模型。
- Board 嵌套路径可能需要后端支持 parent board 链查询。
- 拖拽容器命中、排序、撤销会增加 Canvas 状态复杂度。

