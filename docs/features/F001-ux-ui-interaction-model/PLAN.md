# F001 · UX/UI 交互模型重整实现计划

## 当前代码观察

### Project / Board

- `client/src/pages/BoardPage.tsx`
  - `onSelectProject` 会在没有 Board 时自动创建同名 Board，并立即进入。
  - `projectBoardMap` 维护 Project 到最近 Board 的映射，但这让 Project 选择和 Board 进入耦合。
  - `crumbs` 只表达 Workspace / Project / 当前 Board，不表达 Board 嵌套路径。

- `client/src/components/sidebar/Sidebar.tsx`
  - `TreeNode` 同时负责 Project 展开、Project 选择、Board 列表显示。
  - `BoardList` 只在当前 active Project 下显示，非当前 Project 的 Boards 不可见。
  - Project 数字计数混合了子 Project 和 Board 数量，语义不够清楚。

### Board Card

- `client/src/components/cards/Cards.tsx`
  - `BoardCard` 根节点绑定 `onDoubleClick={onOpen}`。
  - 选中后 `CardToolbar` 也提供 Open board 按钮。
  - Board 卡片内部的 `board-open-hint` 是提示文案，不是明确可聚焦按钮。

- `client/src/pages/BoardPage.tsx`
  - `onOpenBoard` 如果没有 `linkedBoardId` 会创建新 Board 并更新卡片。
  - 新 Board 仍挂在当前 Project 下，未形成可见的 Board 嵌套路径。

### Column

- `client/src/components/cards/Cards.tsx`
  - `ColumnCard` 只包含标题和分隔线。
  - `AUTO_FIT_TYPES` 包含 column，因此 Column 高度由内容自适应，但目前没有内容列表。

- `client/src/components/canvas/Canvas.tsx`
  - 拖拽只更新卡片 `x/y`。
  - 卡片没有 `parentId`、`containerId` 或 `columnId`。
  - `onDrop` 只处理从工具栏创建新卡片，不处理卡片拖入容器。

## 设计决策

### D1 · Project 只做目录容器

Project 不直接代表一个 Board。点击 Project 后展示 Project 详情或空状态，不自动创建 Board。Board 创建必须来自明确入口。

理由：

- 降低 Project 与 Board 的概念混淆。
- Sidebar 层级更接近用户对文件夹/文档的理解。
- 为一个 Project 下多个 Board 的管理打基础。

### D2 · Board 是可进入空间

Board 是 Canvas 的承载单元。进入 Board 的入口包括 Sidebar Board、Board Card Open 按钮、面包屑。单击 Board Card 只选中，双击或 Open 进入。

理由：

- 避免误跳转。
- 保持卡片选择和空间导航的边界清晰。

### D3 · Board 嵌套通过 parent board 表达

Board Card 创建的 linked board 使用 `boards.parent_board_id` 表达父子关系，并在前端维护完整路径。

理由：

- 数据库已有 `parent_board_id` 字段。
- 可支持面包屑、返回上层、搜索结果定位。

### D4 · Column 作为容器需要数据模型支持

为卡片增加容器归属字段，建议为 `cards` 增加：

- `parent_card_id TEXT REFERENCES cards(id) ON DELETE SET NULL`
- `container_order REAL NOT NULL DEFAULT 0.0`

初期只允许 Note / Todo 放入 Column，后续再评估 Image / Link / Board。

理由：

- 仅靠 `x/y` 无法稳定表达“在 Column 内”。
- 排序需要独立于画布坐标。

## 方案拆分

### 阶段 1 · 信息架构与 Sidebar

改动点：

- `client/src/pages/BoardPage.tsx`
  - 拆分 `onSelectProject` 与 `onSelectBoard` 的职责。
  - 点击 Project 不再自动创建 Board。
  - 新增 Project 选中但无 Board 时的主区域空状态。

- `client/src/components/sidebar/Sidebar.tsx`
  - Project 节点负责展开/收起。
  - Board 节点作为 Project 下的稳定子项展示。
  - Board 创建入口固定在 Project 下。
  - 计数拆分为子 Project 数、Board 数，或改为更清晰的标签。

预期结果：

- 用户能清楚看到 Project 下有哪些 Board。
- Project 选择和 Board 进入不再混在一次点击里。

### 阶段 2 · Board 嵌套与导航

改动点：

- `server/internal/db/boards.go`
  - 确认 CreateBoard 支持 `parent_board_id`。
  - 如当前 API 不支持，新增参数或新建专用方法。

- `server/internal/handler/boards.go`
  - 创建 Board 时允许传入 `parentBoardId`。
  - 获取 Board 时可返回父链信息，或提供单独接口。

- `client/src/api/boards.api.ts`
  - create 参数支持 `parentBoardId`。
  - board 类型扩展 parent/path 信息。

- `client/src/pages/BoardPage.tsx`
  - `onOpenBoard` 创建 linked board 时传入当前 Board 作为 parent。
  - 面包屑展示 Workspace / Project / 父 Board / 当前 Board。
  - 返回父 Board 时保持视口和选择状态合理清理。

- `client/src/components/cards/Cards.tsx`
  - Board Card 单击只选中。
  - Open 使用明确按钮或双击。
  - Open 入口在视觉上可点击、可聚焦。

预期结果：

- Board 嵌套路径可见。
- 打开 Board 的行为统一。

### 阶段 3 · Column 容器化

改动点：

- `server/internal/db/db.go`
  - 增加 `cards.parent_card_id`、`cards.container_order`。
  - 增加必要索引。

- `server/internal/db/cards.go`
  - PatchCard 支持更新 parent/container order。
  - 查询 Board 卡片时返回 parent 信息。
  - 删除 Column 时定义子卡片行为：初期建议子卡片回到画布，不级联删除。

- `client/src/types.ts`
  - Card 增加 `parentCardId?: string | null`、`containerOrder?: number`。

- `client/src/components/canvas/Canvas.tsx`
  - 渲染顶层卡片时排除有 `parentCardId` 的卡片。
  - 拖拽时检测 Column 命中。
  - 拖入 Column 时更新 parent/order。
  - 拖出 Column 时清空 parent 并回到画布坐标。

- `client/src/components/cards/Cards.tsx`
  - `ColumnCard` 渲染内部 Note / Todo 列表。
  - Column 内部支持排序、选中、编辑、删除。
  - 增加投放高亮、占位线、空 Column 状态。

预期结果：

- Note / Todo 可进入 Column。
- Column 内外交互一致，不破坏已有编辑能力。

### 阶段 4 · 状态反馈与边界体验

改动点：

- 增加基础 toast 或保存状态组件。
- 对静默失败的 API 操作提供可见反馈。
- 补齐空 Project、空 Board、空 Column、加载失败、无搜索结果状态。
- 删除行为改成软删除或至少提供撤销提示，与 Trash 功能衔接。

预期结果：

- 用户知道操作是否成功保存。
- 错误不会只出现在控制台。

## 数据模型影响

可能新增字段：

```sql
ALTER TABLE cards ADD COLUMN parent_card_id TEXT REFERENCES cards(id) ON DELETE SET NULL;
ALTER TABLE cards ADD COLUMN container_order REAL NOT NULL DEFAULT 0.0;
CREATE INDEX idx_cards_parent ON cards(parent_card_id);
```

可能扩展请求/响应：

- `Board` 返回父链 path。
- `Card` 返回 `parentCardId`、`containerOrder`。
- `CreateBoard` 支持 `parentBoardId`。
- `PatchCard` 支持容器归属更新。

## 前端状态影响

当前 `BoardPage.tsx` 集中了 workspace、projects、boards、card mutations、keyboard、context menu 等大量状态。实现过程中建议顺手拆出 hook，但不做大规模重构：

- `useProjectBoardTree`：Project / Board 加载与选择。
- `useBoardData`：当前 Board 的 cards / connections 读写。
- `useCanvasCommands`：添加、删除、复制、打开 Board、容器移动等命令。

拆分原则：

- 只在当前功能需要时拆。
- 不做无关样式重构。
- 保持每个阶段可独立验收。

## 验证计划

- 手动验证：
  - 新建 Project 后不自动进入 Board。
  - 在 Project 下新建 Board 并进入。
  - 创建 Board Card，打开子 Board，面包屑可返回。
  - Note / Todo 拖入 Column，排序，拖出。
  - 删除、复制、撤销在顶层和 Column 内表现一致。

- 类型检查：
  - `npx tsc --noEmit`

- 后端检查：
  - `go test ./...`
  - 若没有测试，至少运行 `go build ./...`

## 潜在风险与处理

- 风险：调整 Project 点击行为会改变已有使用习惯。  
  处理：提供清晰空状态和“New board”主按钮。

- 风险：Column 容器化增加 Canvas 拖拽复杂度。  
  处理：初期仅支持 Note / Todo，Image / Link / Board 暂不进入 Column。

- 风险：Board path 需要多次请求。  
  处理：先随 Board 详情返回父链，避免前端递归请求。

- 风险：数据库已有数据没有 parent 字段。  
  处理：新增字段默认 NULL，旧卡片保持顶层卡片。

