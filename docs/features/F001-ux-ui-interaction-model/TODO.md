# F001 · UX/UI 交互模型重整 TODO

## 阶段 1 · 信息架构与 Sidebar

- [x] **1.1** `BoardPage.tsx` — 拆分 `onSelectProject` 与 `onSelectBoard`：点击 Project 只展开/收起 Sidebar 节点，不自动创建 Board，不跳转 Board 视图
- [x] **1.2** `BoardPage.tsx` — 当 Project 选中但无 Board 时，主区域渲染 Project 专属空状态（带 "+ New Board" 按钮）
- [x] **1.3** `Sidebar.tsx` — 重写 `TreeNode`：Project 展开/收起独立；Board 作为 Project 子项，每个都可点击进入
- [x] **1.4** `Sidebar.tsx` — 固定 Board 创建入口：每个 Project 下显示 "+ New Board" 按钮；`onNewProject` / `onNewSubProject` 移除隐式创建 Board 逻辑

---

## 阶段 2 · Board 嵌套与导航

- [x] **2.1** `server/internal/db/boards.go` — `Board` struct 增加 `ParentBoardID *string`；`CreateBoard` 接受 `parentBoardID *string` 参数；`GetBoardByID` 返回 `parent_board_id`；新增 `GetBoardAncestors(db, boardID)` 返回完整祖先链
- [x] **2.2** `server/internal/handler/boards.go` — `CreateBoard` handler 从请求体读取 `parentBoardId`；`GetBoard` handler 响应中包含 `parentBoardId` 及 `path`（祖先链 id+name 数组）
- [x] **2.3** `client/src/api/boards.api.ts` — `createBoard` 参数支持 `parentBoardId?: string`
- [x] **2.4** `client/src/types.ts` — `Board` 增加 `parentBoardId?: string | null`、`path?: BoardPathItem[]`
- [x] **2.5** `BoardPage.tsx` — `onOpenBoard` 创建 linked board 时传入当前 `boardId` 作为 `parentBoardId`；加载 Board 时存储 `path`
- [x] **2.6** `BoardPage.tsx` — 面包屑渲染完整路径：Workspace / Project / [父 Board...] / 当前 Board，每段可点击导航返回
- [x] **2.7** `client/src/components/cards/Cards.tsx` — `board-open-hint` 改为可聚焦的 `<button>`，onClick 触发 onOpen

---

## 阶段 3 · Column 容器化

- [x] **3.1** `server/internal/db/db.go` — 版本化迁移 `migrateV2`：`ALTER TABLE cards ADD COLUMN parent_card_id`、`container_order`；`CREATE INDEX idx_cards_parent`
- [x] **3.2** `server/internal/db/cards.go` — `Card` struct 增加 `ParentCardID *string`、`ContainerOrder float64`；`GetCardsByBoard` / `DuplicateCard` scan 包含新字段；新增 `PatchCardFull` 支持容器归属更新（含 `ClearParent`）
- [x] **3.3** `server/internal/handler/cards.go` — PatchCard handler 使用 `PatchCardFull`；`model/marshal.go` 解析 `parentCardId`、`containerOrder`、`clearParent`；`model/types.go` `CardResp` 包含新字段
- [x] **3.4** `client/src/types.ts` — `Card` 增加 `parentCardId?: string | null`、`containerOrder?: number`
- [x] **3.5** `client/src/api/cards.api.ts` — `patchCard` 已支持 `Record<string, unknown>`，无需改动
- [x] **3.6** `client/src/components/canvas/Canvas.tsx` — `topLevelCards` 过滤 `parentCardId` 卡片；拖拽结束 AABB 命中检测，命中列则调用 `onMoveToColumn`；新增 `onMoveToColumn` prop
- [x] **3.7** `client/src/components/cards/Cards.tsx` — `ColumnCard` 内部渲染 `ColumnChildCard` 列表（Note / Todo）；支持编辑、删除、移出列；拖入时高亮边框；空 Column 显示提示

---

## 阶段 4 · 状态反馈与边界体验

- [x] **4.1** 新增 `Toast` 组件 (`client/src/components/ui/Toast.tsx`)；`BoardPage` 挂载 `ToastContainer`；Board 加载失败 toast
- [x] **4.2** 空 Project 时主区域显示 emoji + 项目名 + "+ New Board" 按钮；空 Column 显示"拖入卡片"提示
- [x] **4.3** Board 加载失败：`catch` 中调用 `showToast('Failed to load board', 'error')`

---

## 收尾

- [x] 运行 `tsc --noEmit` 确认无类型错误 ✓
- [x] 运行 `go build ./...` 确认后端编译通过 ✓
- [x] 将 TODO.md 所有 `[ ]` 改为 `[x]`
- [x] 更新 `docs/roadmap.md`
