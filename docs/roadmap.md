# Dotty — Roadmap

本文档用于追踪 Dotty 后续功能与技术优化方向。功能进入开发前，需按项目指引创建对应 `docs/features/F<NNN>-<slug>/`、`docs/issues/I<NNN>-<slug>/` 或 `docs/tech/T<NNN>-<slug>/` 文档。

优先级：

| 标记 | 含义 |
|------|------|
| P0 | 阻塞问题，影响基本可用性 |
| P1 | 近期优先，完善核心产品闭环 |
| P2 | 中期增强，提升创作效率与协作体验 |
| P3 | 后期扩展，面向更完整的产品化能力 |

---

## 已完成功能

### 基础工程

- [x] Go 后端服务：Chi 路由、SQLite、WAL、外键约束、自动建表
- [x] React + Vite + TypeScript 前端工程
- [x] 根目录 `Makefile` 一键启动开发环境
- [x] `.env.example`、`.gitignore`、基础项目文档

### 账号与工作区

- [x] 用户注册、登录、JWT 鉴权
- [x] 注册后自动创建个人 workspace
- [x] 获取当前用户信息
- [x] Workspace 列表、详情、重命名

### Project / Board 管理

- [x] Project 树创建、重命名、删除
- [x] 创建 project 时自动创建同名 board
- [x] Project 支持子项目
- [x] Project 下支持多个 board
- [x] Board 创建、重命名、删除、加载
- [x] Topbar 面包屑跳转
- [x] Sidebar 项目与 board 搜索

### Canvas 编辑

- [x] 无限画布平移、缩放
- [x] 卡片拖拽、缩放、框选、多选
- [x] 卡片对齐吸附与辅助线
- [x] Undo / Redo
- [x] Minimap 缩略图
- [x] 视口位置防抖持久化
- [x] 键盘快捷键与快捷键面板

### 卡片能力

- [x] Note 卡片
- [x] Image 卡片
- [x] Link 卡片
- [x] Todo 卡片
- [x] Column 卡片
- [x] Board 卡片
- [x] 卡片复制、删除、颜色、尺寸、封面等基础编辑
- [x] Board 卡片可创建并跳转到 linked board

### 连接线

- [x] 卡片连接器
- [x] Hand / Bezier / Straight 三种线型
- [x] 连接线创建、删除、标签编辑

### 文件与链接

- [x] 图片上传到本地 `server/uploads/`
- [x] 上传文件静态访问
- [x] Link 卡片 URL 输入
- [x] Open Graph 元信息解析：标题、域名、favicon、封面图

### 分享

- [x] Board 分享 token 生成与撤销
- [x] 公开只读分享页 `/share/:token`
- [x] 分享页支持查看、平移、缩放

### 视觉与设置

- [x] Cream / Dark / White 主题切换
- [x] 设置弹窗
- [x] 主题本地持久化

---

## 近期优先

### P1 · Trash / 最近删除

- [ ] 完善 Sidebar 的 Recently deleted 入口
- [ ] Project 删除后进入回收站，而不是只从列表消失
- [ ] Board 删除进入回收站
- [ ] Card 删除支持恢复或短期撤销
- [ ] 支持恢复、彻底删除
- [ ] 明确软删除数据的保留范围与清理策略

价值：减少误删风险，补齐创作工具的安全感。  
依赖：现有 `projects.is_deleted` 字段，可能需要为 board/card 增加软删除字段。

### P1 · 全文搜索

- [ ] 全局搜索项目、board、卡片内容
- [ ] 搜索结果按类型分组
- [ ] 点击结果跳转到对应 board，并定位、高亮卡片
- [ ] 支持快捷键打开搜索面板
- [ ] 评估 SQLite FTS5 或轻量内存索引

价值：board 内容变多后，搜索会成为核心导航能力。  
依赖：需要定义各类 card 可检索字段。

### P1 · Workspace 邀请

- [ ] Workspace 成员列表
- [ ] 生成邀请链接
- [ ] 接受邀请后加入 workspace
- [ ] 支持成员角色：owner / editor / viewer
- [ ] 后续再接入邮件发送

价值：从个人工具走向多人协作。  
依赖：现有 `workspace_members` 表。

### P1 · 主题云端持久化

- [ ] `PATCH /api/auth/me` 更新用户主题
- [ ] 登录后使用 `users.theme` 初始化主题
- [ ] 保留 localStorage 作为离线或未同步兜底

价值：工作量小，能补齐设置体验。  
依赖：现有 `users.theme` 字段。

### P1 · Docker 部署

- [ ] 后端 Dockerfile
- [ ] 前端构建产物由 Go 服务统一托管
- [ ] `docker-compose.yml` 管理服务、数据目录、uploads
- [ ] 环境变量文档
- [ ] 生产启动命令与健康检查

价值：让项目具备实际部署与试用条件。

---

## 中期功能

### P1 · UX/UI 体验改进

- [ ] 重新梳理 Project / Board 的信息架构：明确 Project 是目录容器，Board 是可进入的创作空间
- [ ] 优化项目层级管理：支持更直观的新建子项目、拖拽调整层级、拖拽排序
- [ ] 优化 Sidebar 中 Project 与 Board 的展示关系，避免当前“项目下自动挂多个 board”的层级含义不清
- [ ] Board 支持嵌套：Board 内的 Board 卡片可进入子 Board，并在面包屑中展示完整路径
- [ ] Board 点击行为统一：单击选中或聚焦，双击/显式打开按钮进入，避免误跳转
- [ ] Board 卡片、Sidebar Board、面包屑跳转规则保持一致
- [ ] Note 和 Todo 支持放入 Column 容器
- [ ] Column 支持拖入、拖出、排序、容器内多选
- [ ] Column 内卡片与画布卡片保持同一套编辑能力：复制、删除、颜色、快捷键、撤销
- [ ] 容器交互需要明确视觉反馈：可投放区域、高亮、占位线、拖拽失败反馈
- [ ] 补齐空状态与边界状态：无项目、无 board、空 Column、无搜索结果、加载失败
- [ ] 统一关键交互的指针样式、hover 状态、选中态、焦点态
- [ ] 检查移动端或窄屏下 Sidebar、Topbar、Canvas 工具栏的可用性

价值：这些是当前创作流里最容易产生困惑的交互细节，应优先于更大的协作功能处理。  
依赖：需要先确认 Project / Board / Column 的产品语义，再拆分为具体功能文档。

### P2 · 模板选择器

- [ ] 新建 board 时可选择模板
- [ ] 支持空白、项目计划、灵感墙、竞品分析、Moodboard、路线图等模板
- [ ] 模板生成预设卡片与连接线布局
- [ ] 支持从当前 board 保存为模板

### P2 · 导出 PNG / PDF

- [ ] 导出当前视口为 PNG
- [ ] 导出全部内容为 PNG
- [ ] 支持透明背景或主题背景
- [ ] 评估 PDF 导出
- [ ] 处理图片跨域、字体、缩放精度

### P2 · 批量编辑增强

- [ ] 多选后统一修改颜色
- [ ] 多选后统一对齐、分布
- [ ] 多选复制到当前 board 或其他 board
- [ ] 支持组合 / 取消组合
- [ ] 支持锁定卡片位置

### P2 · 卡片搜索与定位

- [ ] 当前 board 内搜索卡片
- [ ] 搜索结果点击后平滑定位到卡片
- [ ] 定位后短暂高亮
- [ ] 支持只搜当前 board 或全 workspace

### P2 · Board 卡片增强

- [ ] 自动统计 linked board 内卡片数量
- [ ] 显示 linked board 最近更新时间
- [ ] 支持更换封面、颜色、图标
- [ ] Board 卡片右键菜单提供打开、新标签打开、取消链接

### P2 · 评论与批注

- [ ] 卡片级评论
- [ ] Board 级评论列表
- [ ] 分享页 comment 权限
- [ ] 评论解决 / 重新打开
- [ ] 评论未读状态

### P2 · 视图扩展

- [ ] 当前 board 的列表视图
- [ ] Todo 卡片聚合视图
- [ ] 按类型、颜色、更新时间筛选
- [ ] 支持从列表视图跳回画布位置

---

## 后期扩展

### P3 · 实时协作

- [ ] Go WebSocket 服务
- [ ] 卡片变更广播
- [ ] 连接线变更广播
- [ ] 前端 `useCollabSync`
- [ ] 冲突策略先采用 last-write-wins
- [ ] 断线重连与状态恢复

### P3 · 协作光标

- [ ] 广播在线成员鼠标位置
- [ ] 显示其他用户光标与昵称
- [ ] 显示其他用户当前选中卡片
- [ ] 降低高频事件带宽占用

### P3 · 权限体系

- [ ] Workspace role：owner / admin / editor / viewer
- [ ] Board 级分享权限：view / comment / edit
- [ ] API 层统一权限判断
- [ ] 前端按权限隐藏或禁用编辑入口

### P3 · 通知

- [ ] 邀请通知
- [ ] 评论提及通知
- [ ] 分享被访问或评论通知
- [ ] 后续评估邮件或站内通知

### P3 · 历史版本

- [ ] Board 快照
- [ ] 卡片修改历史
- [ ] 恢复到历史版本
- [ ] 历史记录压缩策略

---

## 技术优化

### P1 · 错误提示与保存状态

- [ ] 前端 API 失败不再静默吞掉
- [ ] 增加 toast 或轻量状态提示
- [ ] 显示保存中、已保存、保存失败
- [ ] 上传失败、分享失败、权限失败给出明确反馈

### P1 · 访问控制收口

- [ ] 抽出统一 board/project/workspace 访问校验
- [ ] 减少 handler 内重复权限逻辑
- [ ] 明确 owner/editor/viewer 行为边界

### P1 · 生产安全

- [ ] CORS 锁定允许域名
- [ ] 登录与注册限流
- [ ] JWT secret 启动时强校验
- [ ] 上传 MIME 与扩展名校验
- [ ] 上传文件缓存头与下载安全头

### P2 · 自动化测试

- [ ] 后端 DB 层单元测试
- [ ] 后端 handler 集成测试
- [ ] 前端核心 hook 测试
- [ ] Playwright smoke：注册、登录、创建 project、创建卡片、分享
- [ ] CI 中运行 `go test ./...` 与 `npm run build`

### P2 · 数据库迁移机制

- [ ] 引入 schema version
- [ ] 增量 migration 文件
- [ ] 支持从旧版本自动升级
- [ ] 为软删除、邀请、评论等新字段做迁移准备

### P2 · 前端状态结构整理

- [ ] 评估将 `BoardPage.tsx` 内状态拆分为 hooks
- [ ] 抽出 `useBoardData`
- [ ] 抽出 `useProjectTree`
- [ ] 抽出 `useCanvasCommands`
- [ ] 降低页面组件复杂度

### P2 · 性能优化

- [ ] 大量卡片下的渲染性能 profiling
- [ ] Canvas 卡片虚拟化或按视口裁剪渲染
- [ ] 拖拽过程减少 React 状态更新压力
- [ ] Minimap 渲染节流
- [ ] 批量保存节流与失败重试

### P3 · 文件存储抽象

- [ ] 抽象本地磁盘存储接口
- [ ] 支持 S3/R2/OSS 等对象存储
- [ ] 上传文件 metadata 入库
- [ ] 文件引用计数与清理任务

---

## 建议实施顺序

1. P1 · UX/UI 体验改进
2. P1 · 主题云端持久化
3. P1 · 错误提示与保存状态
4. P1 · Trash / 最近删除
5. P1 · 全文搜索
6. P1 · Workspace 邀请
7. P1 · Docker 部署
8. P2 · 模板选择器
9. P2 · 导出 PNG / PDF
10. P2 · 自动化测试
11. P3 · 实时协作与协作光标
