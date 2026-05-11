# Dotty — TODO

优先级：🔴 P0 阻塞 / 🟠 P1 MVP 必须 / 🟡 P2 体验完整 / 🟢 P3 后期扩展

---

## 🔴 P0 — 脚手架 ✅ 已完成

- [x] `server/` Go module 初始化（`github.com/haotrr/dotty/server`）
- [x] 安装后端依赖：chi、modernc.org/sqlite、golang-jwt/jwt/v5、golang.org/x/crypto、go-playground/validator、google/uuid
- [x] `client/` Vite + React 18 + TypeScript 初始化
- [x] `client/vite.config.ts` 配置 `/api` + `/uploads` proxy → `localhost:8080`
- [x] 根目录 `Makefile`：`make dev` 并行启动 server + client
- [x] `.gitignore` 补全
- [x] `.env.example`（PORT、JWT_SECRET、DB_PATH）

---

## 🟠 P1 — 后端核心 ✅ 已完成

### DB 层

- [x] `server/internal/db/db.go`：SQLite Open，WAL 模式，外键约束，内嵌 schema 自动建表
- [x] `server/internal/db/users.go`：CreateUser、GetUserByEmail、GetUserByID
- [x] `server/internal/db/workspaces.go`：CreateWorkspace（含 member 插入）、GetWorkspacesForUser、IsMember
- [x] `server/internal/db/projects.go`：CreateProject、GetProjectsByWorkspace、PatchProject、DeleteProject（软删除）
- [x] `server/internal/db/boards.go`：CreateBoard、GetBoardByID、GetBoardsByProject、PatchBoard、DeleteBoard
- [x] `server/internal/db/cards.go`：CreateCard（按类型设默认 card_data）、GetCardsByBoard、PatchCard（合并 card_data JSON）、BatchPatchPositions、DeleteCard、DuplicateCard
- [x] `server/internal/db/connections.go`：CreateConnection、GetConnectionsByBoard、PatchConnection、DeleteConnection

### 服务 & 中间件

- [x] `server/internal/service/auth.go`：bcrypt 哈希、JWT HS256 签发/校验（30 天有效期）
- [x] `server/internal/middleware/auth.go`：Bearer token 提取，userID 注入 context
- [x] `server/internal/middleware/cors.go`：开发期宽松 CORS

### Handler

- [x] `server/internal/model/marshal.go`：CardResp.MarshalJSON（card_data 展平到顶层）、PatchCardReq.UnmarshalJSON（分离位置字段与 extra）
- [x] `handler/auth.go`：POST /api/auth/register（自动建 workspace）、POST /api/auth/login、GET /api/auth/me
- [x] `handler/workspaces.go`：GET /api/workspaces、GET /api/workspaces/:wsId
- [x] `handler/projects.go`：GET/POST /api/workspaces/:wsId/projects、PATCH/DELETE /api/projects/:projectId
- [x] `handler/boards.go`：GET/PATCH/DELETE /api/boards/:boardId、POST /api/workspaces/:wsId/boards
- [x] `handler/cards.go`：POST/PATCH/DELETE card，POST batch，POST duplicate
- [x] `handler/connections.go`：POST/PATCH/DELETE connection
- [x] `handler/uploads.go`：POST /api/uploads（multipart，10 MB 限制，静态文件路由）
- [x] `server/main.go`：Chi 路由注册，Logger + Recoverer，静态上传文件服务

**验收**：`go build ./...` 通过，注册/登录/CRUD API 端到端 smoke test 全部通过 ✅

---

## 🟠 P1 — 前端核心 ✅ 已完成

### 类型 & API 层

- [x] `client/src/types.ts`：User、Workspace、Project、Board、Card、Connection、Viewport、ContextMenuItem
- [x] `client/src/api/client.ts`：fetch 封装（Bearer token、204 处理、错误抛出）
- [x] `client/src/api/auth.api.ts`
- [x] `client/src/api/boards.api.ts`
- [x] `client/src/api/cards.api.ts`
- [x] `client/src/api/connections.api.ts`
- [x] `client/src/api/projects.api.ts`

### Auth 流程

- [x] `client/src/store/AuthContext.tsx`：{ user, loading, login, register, logout }，token 存 localStorage
- [x] `client/src/components/auth/LoginPage.tsx`
- [x] `client/src/components/auth/RegisterPage.tsx`
- [x] `client/src/App.tsx`：路由守卫，未登录跳 /login

### UI 组件

- [x] `client/src/components/ui/Icon.tsx`：所有 Lucide-style SVG 图标（TypeScript）
- [x] `client/src/components/sidebar/Sidebar.tsx`：workspace 名、project 树搜索、注销
- [x] `client/src/components/canvas/Canvas.tsx`：拖拽、平移、缩放、框选、对齐吸附、连接器绘制（hand/bezier/straight）
- [x] `client/src/components/cards/Cards.tsx`：NoteCard、ImageCard、LinkCard、TodoCard、ColumnCard、BoardCard、CardToolbar（颜色/尺寸/图片/封面）
- [x] `client/src/components/layout/Topbar.tsx`：面包屑 + Undo/Redo
- [x] `client/src/components/layout/AddToolbar.tsx`：6 种卡片类型，支持拖放定位
- [x] `client/src/components/layout/ZoomControl.tsx`：缩放 + 连接线样式切换
- [x] `client/src/components/modals/ContextMenu.tsx`

### Hooks & 页面

- [x] `client/src/hooks/useHistory.ts`：undo/redo，80 步上限
- [x] `client/src/hooks/usePersist.ts`：防抖辅助
- [x] `client/src/pages/BoardPage.tsx`：workspace/project 加载，board 懒加载，card/connection 全量 CRUD，键盘快捷键（Delete/⌘Z/⌘D/Esc）
- [x] `client/src/main.tsx`：BrowserRouter + AuthProvider

### 样式

- [x] `client/src/styles/meridian.css`、`app.css`、`cards.css`（从 web/ 迁移）
- [x] `client/src/styles/auth.css`：登录/注册页、context menu

**验收**：`npm run build` 通过，`tsc -b` 零报错，浏览器渲染登录页 ✅

---

## 🟡 P2 — 体验完善

### 文件上传 ✅ 已完成

- [x] `client/src/hooks/useUpload.ts`：封装上传逻辑
- [x] `ImageCard`：空状态点击/拖拽触发上传，有 url 时渲染真实图片，支持 Replace

### 分享链接 ✅ 已完成

- [x] `server/internal/db/boards.go`：SetShareToken、GetBoardByShareToken（share_token 字段已在 schema）
- [x] `server/internal/handler/share.go`：POST /api/boards/:id/share（生成 token），DELETE（撤销），GET /api/share/:token（无认证）
- [x] `server/main.go`：注册分享路由
- [x] `client/src/pages/SharedBoardPage.tsx`：只读 Canvas，路由 /share/:token，支持平移/缩放
- [x] `client/src/components/modals/ShareDialog.tsx`：接入真实 token，Enable/Revoke 完整流程

### 项目管理完善 ✅ 已完成

- [x] 创建 project 时自动创建同名 board，直接跳转进入
- [x] Sidebar 支持新建 project（内联命名框 + 表情选择器）
- [x] Sidebar 右键菜单：重命名、删除 project
- [x] Topbar 面包屑可点击跳转

### Canvas 体验 ✅ 已完成

- [x] Minimap 缩略图
- [x] 键盘快捷键面板（ShortcutsPanel）
- [ ] 模板选择器（TemplatePicker）— 移至 P3
- [x] viewport 离开时防抖持久化到后端（PATCH /api/boards/:id）

### Link 卡片增强 ✅ 已完成

- [x] `server/internal/handler/og.go`：GET /api/og?url= 解析 OG meta（title/favicon/image/domain）
- [x] LinkCard：空状态输入 URL，自动 fetch OG 数据填充，展示封面图 + favicon

---

## 🟢 P3 — 后期扩展

- [ ] **实时协作**：Go WebSocket 广播卡片变更（last-write-wins），前端 useCollabSync hook
- [ ] **协作光标**：WebSocket 广播鼠标位置，渲染其他用户光标
- [ ] **全文搜索**：SQLite FTS5，GET /api/search?q=keyword
- [ ] **邮件邀请**：生成 token 邀请邮件，接受后加入 workspace
- [ ] **主题持久化**：PATCH /api/auth/me 更新 users.theme
- [ ] **导出 PNG**：Canvas 截图（html2canvas 或服务端 headless 合成）
- [ ] **Docker 部署**：Dockerfile + docker-compose.yml，Go binary 同时 serve dist/ 和 uploads/
- [ ] **生产安全**：CORS 锁定域名，速率限制，HTTPS only
