# Dotty — 完整实现计划

## 技术选型

| 层 | 技术 |
|----|------|
| 前端 | Vite + React 18 + TypeScript |
| 后端 | Go + Chi 路由框架 |
| 数据库访问 | SQLC（SQL → 类型安全 Go 代码生成） |
| 数据库 | SQLite（modernc.org/sqlite，纯 Go，无 CGO） |
| 数据库迁移 | golang-migrate |
| 认证 | JWT（golang-jwt/jwt） + bcrypt（golang.org/x/crypto） |
| 请求校验 | go-playground/validator |
| 文件存储 | 本地磁盘 `server/uploads/` |
| 工程 | Go module（server） + npm workspace（client） |

---

## 仓库结构

```
Dotty/
├── .gitignore
├── .env.example                          # PORT, JWT_SECRET, DB_PATH
├── PLAN.md                               # 本文件
├── TODO.md                               # 优先级任务清单
│
├── server/                               # Go 后端
│   ├── main.go                           # 入口：初始化 DB、注册路由、启动 HTTP server
│   ├── go.mod
│   ├── go.sum
│   │
│   ├── internal/
│   │   ├── db/
│   │   │   ├── db.go                     # 打开 SQLite 连接，开启 WAL/外键
│   │   │   ├── schema.sql                # 建表 DDL（所有表的权威来源）
│   │   │   ├── queries/                  # SQLC .sql 查询文件（一域一文件）
│   │   │   │   ├── users.sql
│   │   │   │   ├── workspaces.sql
│   │   │   │   ├── projects.sql
│   │   │   │   ├── boards.sql
│   │   │   │   ├── cards.sql
│   │   │   │   └── connections.sql
│   │   │   └── generated/                # sqlc generate 输出，不手动修改
│   │   │       ├── db.go
│   │   │       ├── models.go
│   │   │       └── *.sql.go
│   │   │
│   │   ├── handler/                      # HTTP handlers，薄层：解析 → 调 service → 响应
│   │   │   ├── auth.go                   # POST /api/auth/register|login, GET /api/auth/me
│   │   │   ├── workspaces.go
│   │   │   ├── projects.go
│   │   │   ├── boards.go
│   │   │   ├── cards.go
│   │   │   ├── connections.go
│   │   │   ├── uploads.go
│   │   │   └── share.go
│   │   │
│   │   ├── middleware/
│   │   │   ├── auth.go                   # JWT 校验，将 userID 写入 context
│   │   │   └── cors.go                   # 开发期允许 localhost:5173
│   │   │
│   │   ├── service/                      # 业务逻辑，调 db/generated
│   │   │   ├── auth.go                   # HashPassword, VerifyPassword, SignJWT, VerifyJWT
│   │   │   ├── board.go                  # GetFullBoard（cards + connections 聚合）
│   │   │   └── share.go                  # 生成/校验分享 token
│   │   │
│   │   └── model/                        # 请求/响应结构体（与 DB model 分离）
│   │       ├── auth.go
│   │       ├── board.go
│   │       ├── card.go
│   │       └── errors.go                 # 统一错误响应格式
│   │
│   ├── migrations/                       # golang-migrate SQL 迁移文件
│   │   ├── 001_init.up.sql
│   │   └── 001_init.down.sql
│   ├── uploads/                          # 用户上传文件（.gitignore 内容）
│   └── sqlc.yaml                         # SQLC 配置
│
├── client/                               # Vite + React 前端 workspace
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts                    # proxy: /api → localhost:3000
│   ├── index.html
│   │
│   └── src/
│       ├── main.tsx
│       ├── App.tsx                       # 路由根：AuthGate → WorkspaceLayout or LoginPage
│       │
│       ├── api/
│       │   ├── client.ts                 # 唯一 fetch 出口，自动附 Authorization 头
│       │   ├── auth.api.ts
│       │   ├── boards.api.ts
│       │   ├── cards.api.ts
│       │   ├── connections.api.ts
│       │   ├── projects.api.ts
│       │   ├── uploads.api.ts
│       │   └── share.api.ts
│       │
│       ├── hooks/
│       │   ├── useAuth.ts                # 读写 localStorage token，提供 user 上下文
│       │   ├── useBoard.ts               # 加载 board，封装所有 card/connection mutations
│       │   ├── useHistory.ts             # undo/redo（仅内存，从 app.jsx 提取）
│       │   ├── useProjectTree.ts         # 加载工作区项目树，增删节点
│       │   ├── usePersist.ts             # debounce 500ms 自动保存
│       │   └── useUpload.ts              # 文件拖拽上传
│       │
│       ├── store/
│       │   ├── AuthContext.tsx
│       │   └── BoardContext.tsx
│       │
│       ├── components/
│       │   ├── canvas/
│       │   │   ├── Canvas.tsx            # 迁移自 canvas.jsx（最小修改量）
│       │   │   ├── ConnectorLayer.tsx
│       │   │   ├── AlignmentGuides.tsx
│       │   │   └── Minimap.tsx
│       │   │
│       │   ├── cards/
│       │   │   ├── Card.tsx
│       │   │   ├── NoteCard.tsx
│       │   │   ├── ImageCard.tsx         # 新增：真实图片上传
│       │   │   ├── LinkCard.tsx
│       │   │   ├── TodoCard.tsx
│       │   │   ├── ColumnCard.tsx
│       │   │   ├── BoardCard.tsx
│       │   │   ├── CardToolbar.tsx
│       │   │   ├── ConnectorHandles.tsx
│       │   │   └── ImageStub.tsx         # SVG 占位图（无 url 时降级显示）
│       │   │
│       │   ├── sidebar/
│       │   │   ├── Sidebar.tsx
│       │   │   └── TreeNode.tsx
│       │   │
│       │   ├── layout/
│       │   │   ├── Topbar.tsx
│       │   │   ├── AddToolbar.tsx
│       │   │   └── ZoomControl.tsx
│       │   │
│       │   ├── modals/
│       │   │   ├── ShareDialog.tsx       # 接真实 API
│       │   │   ├── TemplatePicker.tsx
│       │   │   ├── ShortcutsPanel.tsx
│       │   │   └── ContextMenu.tsx
│       │   │
│       │   ├── auth/
│       │   │   ├── LoginPage.tsx
│       │   │   └── RegisterPage.tsx
│       │   │
│       │   └── ui/
│       │       ├── Icon.tsx
│       │       ├── Button.tsx
│       │       └── Modal.tsx
│       │
│       ├── pages/
│       │   ├── BoardPage.tsx             # 主画布页（承接原 App 状态）
│       │   └── SharedBoardPage.tsx       # 只读分享页
│       │
│       └── styles/
│           ├── meridian.css              # 复用 web/meridian.css
│           ├── app.css                   # 复用 web/app.css
│           └── cards.css                 # 复用 web/cards.css
│
└── web/                                  # 原静态 demo，保留作参考，不再维护
```

---

## 数据库 Schema

### 设计原则

- 坐标/尺寸用 `REAL`，SQLite 无需区分 FLOAT/DOUBLE
- `card_data` 字段存各类型差异化数据（JSON TEXT），避免 6 张 card 子表
- `sort_order` 使用小数（类 Figma），支持在任意两项之间插入而不需全局重排
- connections 独立成表，cards 变更时不触及 connection 行
- 软删除：`is_deleted` 标记，Trash 功能依赖此字段

### 表定义

**users**
```sql
id            TEXT    PRIMARY KEY   -- nanoid, e.g. "usr_abc123"
email         TEXT    NOT NULL UNIQUE
name          TEXT    NOT NULL
password_hash TEXT    NOT NULL
avatar_url    TEXT
theme         TEXT    DEFAULT 'cream'  -- 用户级主题偏好
created_at    INTEGER NOT NULL          -- Unix ms
updated_at    INTEGER NOT NULL
```

**workspaces**
```sql
id         TEXT    PRIMARY KEY
name       TEXT    NOT NULL
owner_id   TEXT    NOT NULL REFERENCES users(id)
plan       TEXT    DEFAULT 'free'   -- 'free' | 'pro'
created_at INTEGER NOT NULL
updated_at INTEGER NOT NULL
```

**workspace_members**
```sql
workspace_id TEXT    NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE
user_id      TEXT    NOT NULL REFERENCES users(id) ON DELETE CASCADE
role         TEXT    NOT NULL DEFAULT 'editor'  -- 'owner' | 'editor' | 'viewer'
joined_at    INTEGER NOT NULL
PRIMARY KEY (workspace_id, user_id)
```

**projects**（sidebar 树节点，支持无限层级自引用）
```sql
id           TEXT    PRIMARY KEY
workspace_id TEXT    NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE
parent_id    TEXT    REFERENCES projects(id) ON DELETE CASCADE  -- 树形自引用
name         TEXT    NOT NULL
emoji        TEXT    DEFAULT '📄'
sort_order   REAL    NOT NULL DEFAULT 0.0
is_deleted   INTEGER NOT NULL DEFAULT 0   -- 软删除（放入 Trash）
created_by   TEXT    NOT NULL REFERENCES users(id)
created_at   INTEGER NOT NULL
updated_at   INTEGER NOT NULL
```

**boards**（一个 project 节点对应一个 board；board 卡片也可关联子 board）
```sql
id              TEXT    PRIMARY KEY
project_id      TEXT    REFERENCES projects(id) ON DELETE SET NULL
parent_board_id TEXT    REFERENCES boards(id)   -- 由 board 卡片打开时记父 board
name            TEXT    NOT NULL
viewport_tx     REAL    DEFAULT 0.0
viewport_ty     REAL    DEFAULT 0.0
viewport_scale  REAL    DEFAULT 1.0
share_token     TEXT    UNIQUE              -- NULL 表示未分享
share_permission TEXT   DEFAULT 'view'      -- 'view' | 'comment'
created_by      TEXT    NOT NULL REFERENCES users(id)
created_at      INTEGER NOT NULL
updated_at      INTEGER NOT NULL
```

**cards**
```sql
id              TEXT    PRIMARY KEY
board_id        TEXT    NOT NULL REFERENCES boards(id) ON DELETE CASCADE
type            TEXT    NOT NULL   -- 'note'|'image'|'link'|'todo'|'column'|'board'
x               REAL    NOT NULL
y               REAL    NOT NULL
w               REAL    NOT NULL
h               REAL    NOT NULL
sort_order      REAL    NOT NULL DEFAULT 0.0   -- z-index 顺序
card_data       TEXT    NOT NULL DEFAULT '{}'  -- JSON，各类型专属字段
linked_board_id TEXT    REFERENCES boards(id)  -- 仅 type='board' 时非 NULL
created_by      TEXT    NOT NULL REFERENCES users(id)
created_at      INTEGER NOT NULL
updated_at      INTEGER NOT NULL
```

`card_data` JSON 结构（按类型）：
- **note**：`{ "title": "", "body": "", "color": "yellow", "size": "md" }`
- **image**：`{ "tone": "storm", "label": "", "url": null }`（url 为上传后路径）
- **link**：`{ "title": "", "domain": "", "favicon": "A", "thumb": "film1", "url": "" }`
- **todo**：`{ "title": "", "items": [{ "id": "t1", "text": "", "done": false }] }`
- **column**：`{ "title": "", "color": "paper" }`
- **board**：`{ "name": "", "count": 0, "palette": "a", "color": "paper" }`

**connections**
```sql
id           TEXT    PRIMARY KEY
board_id     TEXT    NOT NULL REFERENCES boards(id) ON DELETE CASCADE
from_card_id TEXT    NOT NULL REFERENCES cards(id) ON DELETE CASCADE
to_card_id   TEXT    NOT NULL REFERENCES cards(id) ON DELETE CASCADE
from_side    TEXT    NOT NULL   -- 'top'|'bottom'|'left'|'right'
to_side      TEXT    NOT NULL
label        TEXT
line_style   TEXT    DEFAULT 'hand'  -- 'hand'|'curve'|'straight'|'dashed'
created_by   TEXT    NOT NULL REFERENCES users(id)
created_at   INTEGER NOT NULL
UNIQUE (board_id, from_card_id, to_card_id)
```

### 索引

```sql
CREATE INDEX idx_projects_workspace  ON projects(workspace_id);
CREATE INDEX idx_projects_parent     ON projects(parent_id);
CREATE INDEX idx_boards_project      ON boards(project_id);
CREATE INDEX idx_cards_board         ON cards(board_id);
CREATE INDEX idx_connections_board   ON connections(board_id);
CREATE INDEX idx_members_user        ON workspace_members(user_id);
```

---

## API 路由清单

### 认证（无需鉴权）

| 方法 | 路径 | 职责 |
|------|------|------|
| POST | `/api/auth/register` | 注册，返回 `{ user, token }` |
| POST | `/api/auth/login` | 登录，返回 `{ user, token }` |
| GET  | `/api/auth/me` | 返回当前用户信息（需 token） |

### Workspace

| 方法 | 路径 | 职责 |
|------|------|------|
| GET  | `/api/workspaces` | 列出当前用户所在的所有 workspace |
| POST | `/api/workspaces` | 创建新 workspace |
| GET  | `/api/workspaces/:id` | 获取详情（含成员列表） |
| PATCH | `/api/workspaces/:id` | 修改名称 |
| POST | `/api/workspaces/:id/members` | 邀请成员（by email） |
| DELETE | `/api/workspaces/:id/members/:userId` | 移除成员 |

### Projects（sidebar 树）

| 方法 | 路径 | 职责 |
|------|------|------|
| GET  | `/api/workspaces/:wid/projects` | 返回完整树结构（递归，带 emoji/sort_order） |
| POST | `/api/workspaces/:wid/projects` | 创建节点（body: name, emoji, parent_id?） |
| PATCH | `/api/projects/:id` | 更新名称/emoji/parent_id/sort_order |
| DELETE | `/api/projects/:id` | 软删除（移入 Trash） |

### Boards

| 方法 | 路径 | 职责 |
|------|------|------|
| GET  | `/api/projects/:pid/boards` | 获取项目下的 board |
| POST | `/api/projects/:pid/boards` | 为项目创建 board |
| GET  | `/api/boards/:id` | 获取 board 全量数据（cards + connections + viewport） |
| PATCH | `/api/boards/:id` | 更新 name / viewport（tx, ty, scale） |
| POST | `/api/boards/:id/share` | 生成/刷新分享 token |
| DELETE | `/api/boards/:id/share` | 撤销分享 |
| GET  | `/api/share/:token` | 公开端点：只读 board 数据（无需认证） |

### Cards

| 方法 | 路径 | 职责 |
|------|------|------|
| POST | `/api/boards/:bid/cards` | 创建卡片 |
| PATCH | `/api/boards/:bid/cards/:id` | 更新单张卡片（partial，只传变更字段） |
| POST | `/api/boards/:bid/cards/batch` | 批量更新（拖拽结束时一次提交多卡坐标） |
| DELETE | `/api/boards/:bid/cards/:id` | 删除卡片（级联删除关联 connections） |
| POST | `/api/boards/:bid/cards/:id/duplicate` | 复制卡片 |

### Connections

| 方法 | 路径 | 职责 |
|------|------|------|
| POST | `/api/boards/:bid/connections` | 创建连接线 |
| PATCH | `/api/boards/:bid/connections/:id` | 更新 label 或 line_style |
| DELETE | `/api/boards/:bid/connections/:id` | 删除连接线 |

### Uploads

| 方法 | 路径 | 职责 |
|------|------|------|
| POST | `/api/uploads` | 上传文件（multipart），返回 `{ url: "/uploads/xxx.jpg" }` |
| GET  | `/uploads/:filename` | 静态文件服务 |

---

## 前端模块设计

### API 客户端层（`client/src/api/`）

`client.ts` 是唯一发起 `fetch` 的地方：
- 自动从 `localStorage` 读取 JWT，附加 `Authorization: Bearer <token>`
- 4xx 抛出带 `status` 和 `message` 的错误对象
- 401 触发自动登出（清 token，重定向 `/login`）

其他 `*.api.ts` 只调用 `client.ts` 暴露的 `baseFetch`，不直接 fetch。

### Hooks 层

**useBoard.ts** — 核心 hook，接收 `boardId`，暴露与原 `app.jsx` 接口一致的 mutation 函数：
- `onCardUpdate(updates, opts)` → 更新本地 state + 触发 `usePersist`
- `onCardDelete(ids)` → 本地 state + API
- `onCardDuplicate(ids)` → API → 并入本地 state
- `onAddCard(type, x, y)` → API → push 到本地 cards
- `onAddConnector(cn)` / `onConnectorUpdate` / `onConnectorDelete`

**usePersist.ts** — debounce 500ms 批量保存：
- 收集期间变化的 card id，500ms 后统一调用 `batchPatchCards`
- 连接线和卡片位移（mouseup 结束）立即保存，不 debounce

**useHistory.ts** — 从 `app.jsx` 直接提取，逻辑不变，仅加 TypeScript 类型

### 组件迁移策略

**Canvas.tsx**：复制 `canvas.jsx`，改扩展名，修复 TypeScript 类型错误，不重构内部逻辑（约 470 行复杂交互）

**ImageCard.tsx**：新增能力：
1. `card_data.url` 为空时显示 `ImageStub`（向下兼容）
2. 点击上传区调用 `useUpload()`
3. 上传成功后调用 `onUpdate({ url: '...' })`，渲染真实 `<img>`

**BoardPage.tsx**：承接原 `App()` 的全部状态和 JSX，数据源改为 `useBoard()` 和 `useProjectTree()`

---

## 实现阶段

### Phase 0 — 脚手架（约 0.5 天）

- [ ] `server/` 初始化：`go mod init`，安装依赖（chi, modernc.org/sqlite, golang-jwt, bcrypt, validator, golang-migrate, sqlc）
- [ ] `client/` 初始化：`npm create vite`，安装 @vitejs/plugin-react + TypeScript
- [ ] `vite.config.ts` 配置 `/api` proxy 到 `localhost:8080`
- [ ] 根级 `Makefile`：`make dev` 并行启动 server + client
- [ ] 验证：两个进程正常启动，proxy 通

### Phase 1 — 数据库 + 认证（约 1 天）

- [ ] 写 `server/internal/db/schema.sql`（全部建表 DDL）
- [ ] 写迁移文件（`migrations/001_init.up.sql`），`golang-migrate` 执行
- [ ] 写 SQLC queries（users），`sqlc generate` 生成 Go 代码
- [ ] 实现 `service/auth.go`（bcrypt hash、JWT sign/verify）
- [ ] 实现 `handler/auth.go`（register、login、me）
- [ ] 实现 `middleware/auth.go`（JWT 校验，注入 userID 到 context）
- [ ] 前端 `LoginPage.tsx`、`RegisterPage.tsx`
- [ ] 前端 `useAuth.ts` + `AuthContext.tsx`
- [ ] 验证：能注册、登录、token 持久化到 localStorage

### Phase 2 — 项目树 + Board 初始化（约 1 天）

- [ ] SQLC queries：workspaces、projects（递归 CTE 树查询）、boards
- [ ] 实现 `handler/workspaces.go`、`handler/projects.go`
- [ ] 实现 `handler/boards.go`（GET 聚合：cards + connections）
- [ ] 实现 `service/board.go`（GetFullBoard）
- [ ] 前端 `useProjectTree.ts` + `Sidebar.tsx`（接真实数据）
- [ ] 前端 `BoardPage.tsx` 初始化（从 URL 读 boardId，调用 `useBoard()`）
- [ ] 验证：登录后看到项目树，点击节点加载画布

### Phase 3 — Canvas 全量 CRUD（约 2 天）**MVP 核心**

- [ ] SQLC queries：cards、connections
- [ ] 实现 `handler/cards.go`（create、patch、batch、delete、duplicate）
- [ ] 实现 `handler/connections.go`（create、patch、delete）
- [ ] 前端 `useBoard.ts` 接入所有 mutations
- [ ] 前端 `usePersist.ts`（debounce 500ms 批量保存）
- [ ] 验证：拖拽、编辑文本、新增/删除卡片、连线——刷新后不丢失

> **MVP 达成判定**：数据持久化，刷新不丢失

### Phase 4 — 文件上传（约 0.5 天）

- [ ] 实现 `handler/uploads.go`（multipart 解析，写 `server/uploads/`）
- [ ] `main.go` 注册静态文件服务（`/uploads/*`）
- [ ] 前端 `useUpload.ts` + `ImageCard.tsx` 真实上传

### Phase 5 — 分享链接（约 0.5 天）

- [ ] 实现 `service/share.go` + `handler/share.go`
- [ ] `GET /api/share/:token` 无认证只读接口
- [ ] 前端 `SharedBoardPage.tsx`（只读 Canvas，无工具栏）
- [ ] 前端 `ShareDialog.tsx` 接真实 API

### Phase 6 — 后期扩展（非 MVP）

- [ ] 实时协作（Go WebSocket + Yjs CRDT 或 operational transform）
- [ ] 邮件邀请成员
- [ ] Link 卡片 URL metadata 抓取（Go 服务端 fetch OG tags）
- [ ] 全文搜索（SQLite FTS5）
- [ ] 自定义域名分享页

---

## 关键决策说明

**card_data 用 JSON 列而不是 6 张子表**
6 种卡片结构差异大，子表需要 JOIN 或 switch 逻辑。JSON 列在 SQLite 中读写以 board 为单位，性能可接受。后期如需在 card_data 内建索引，SQLite 支持 JSON 表达式索引。

**undo/redo history 只存内存**
用户撤销历史不需要跨 session 持久化（Milanote 同策略）。刷新后从服务器拿最新状态，历史清空是合理的产品决策，大幅简化实现。

**debounce 批量保存**
`contentEditable` 的 `onInput` 每次击键都触发，debounce 500ms + 批量 PATCH 是常见最优解。位移和连线等离散操作立即保存，不 debounce。

**Canvas 最小修改量迁移**
`canvas.jsx` 约 470 行，内部交互状态复杂（`interaction.current`、`marquee`、`tempConnector`）。以最小修改量迁移到 TypeScript，不重构内部逻辑，降低引入 bug 的风险。

**不引入 Redux/Zustand**
现有状态是单个画布的局部状态，React Context + 局部 state 足够。`useHistory` 的 undo stack 本质是局部的，不应全局化。

**Go 选择 Chi 而非 Gin**
Chi 是标准 `net/http` 的薄封装，无侵入性，中间件写法与标准库完全兼容。Gin 性能略高但 API 风格与标准库差异较大；项目体量不需要 Gin 的极致性能。

**SQLC 而非 GORM**
SQLC 从手写 SQL 生成类型安全的 Go 函数，无运行时反射，查询行为完全可预测。GORM 的魔法链式 API 在复杂查询（树形递归、聚合）上可读性差，且 SQLite 方言支持参差。

**modernc.org/sqlite 而非 mattn/go-sqlite3**
纯 Go 实现，无 CGO，交叉编译无需配置 C 工具链，CI/CD 更简单。性能在本项目量级（单用户到小团队）完全够用。
