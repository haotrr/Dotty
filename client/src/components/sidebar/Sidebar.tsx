import { useState, useRef, useEffect } from 'react';
import Icon from '../ui/Icon';
import type { Project, Workspace } from '../../types';

const EMOJIS = ['📋','📁','🎨','📝','💡','🚀','🔧','🌟','📊','🎯','🔍','⚡'];

function NewProjectInline({ onConfirm, onCancel, placeholder = 'Project name' }: {
  onConfirm: (name: string, emoji: string) => void;
  onCancel: () => void;
  placeholder?: string;
}) {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState('📋');
  const [showEmoji, setShowEmoji] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const submit = () => { if (name.trim()) onConfirm(name.trim(), emoji); };

  return (
    <div className="new-project-inline">
      <div className="new-project-row">
        <button className="emoji-pick-btn" onClick={() => setShowEmoji(o => !o)}>{emoji}</button>
        <input
          ref={inputRef}
          className="new-project-input"
          value={name}
          onChange={e => setName(e.target.value)}
          placeholder={placeholder}
          onKeyDown={e => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') onCancel(); }}
        />
      </div>
      {showEmoji && (
        <div className="emoji-grid">
          {EMOJIS.map(em => (
            <button key={em} className={`emoji-opt ${em===emoji?'sel':''}`}
              onClick={() => { setEmoji(em); setShowEmoji(false); }}>{em}</button>
          ))}
        </div>
      )}
      <div className="new-project-actions">
        <button className="new-proj-ok" onClick={submit} disabled={!name.trim()}>Create</button>
        <button className="new-proj-cancel" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

// ---- 右键菜单 ----
interface CtxMenu { x: number; y: number; node: Project; }

function TreeContextMenu({ menu, onRename, onDelete, onNewSub, onClose }: {
  menu: CtxMenu;
  onRename: (node: Project) => void;
  onDelete: (node: Project) => void;
  onNewSub: (node: Project) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  // Clamp to viewport
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.right > window.innerWidth - 8)  el.style.left = `${menu.x - rect.width}px`;
    if (rect.bottom > window.innerHeight - 8) el.style.top = `${menu.y - rect.height}px`;
  }, [menu]);

  return (
    <div ref={ref} className="tree-ctx-menu" style={{ top: menu.y, left: menu.x }}>
      <div className="ctx-item" onClick={() => { onRename(menu.node); onClose(); }}>
        <div className="ctx-icon"><Icon name="text" size={13}/></div>
        <span className="ctx-label">Rename</span>
      </div>
      <div className="ctx-item" onClick={() => { onNewSub(menu.node); onClose(); }}>
        <div className="ctx-icon"><Icon name="plus" size={13}/></div>
        <span className="ctx-label">New sub-project</span>
      </div>
      <div className="ctx-item danger" onClick={() => { onDelete(menu.node); onClose(); }}>
        <div className="ctx-icon"><Icon name="trash" size={13}/></div>
        <span className="ctx-label">Delete</span>
      </div>
    </div>
  );
}

// ---- rename inline ----
function RenameInline({ node, onConfirm, onCancel }: {
  node: Project;
  onConfirm: (name: string, emoji: string) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(node.name);
  const [emoji, setEmoji] = useState(node.emoji);
  const [showEmoji, setShowEmoji] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => { inputRef.current?.focus(); inputRef.current?.select(); }, []);
  const submit = () => { if (name.trim()) onConfirm(name.trim(), emoji); };

  return (
    <div className="new-project-inline" style={{ margin: '2px 8px' }}>
      <div className="new-project-row">
        <button className="emoji-pick-btn" onClick={() => setShowEmoji(o => !o)}>{emoji}</button>
        <input ref={inputRef} className="new-project-input" value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') submit(); if (e.key === 'Escape') onCancel(); }}/>
      </div>
      {showEmoji && (
        <div className="emoji-grid">
          {EMOJIS.map(em => (
            <button key={em} className={`emoji-opt ${em===emoji?'sel':''}`}
              onClick={() => { setEmoji(em); setShowEmoji(false); }}>{em}</button>
          ))}
        </div>
      )}
      <div className="new-project-actions">
        <button className="new-proj-ok" onClick={submit} disabled={!name.trim()}>Save</button>
        <button className="new-proj-cancel" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}

// ---- board list under a project ----
interface BoardListProps {
  projectId: string;
  boards: { id: string; name: string }[];
  currentBoardId: string | null;
  depth: number;
  onSelectBoard: (boardId: string, projectId: string) => void;
  onNewBoard: (projectId: string) => void;
  onDeleteBoard: (boardId: string, projectId: string) => void;
  onRenameBoard: (boardId: string, projectId: string, name: string) => void;
}

function BoardItem({ board, projectId, active, depth, onSelect, onDelete, onRename }: {
  board: { id: string; name: string };
  projectId: string;
  active: boolean;
  depth: number;
  onSelect: () => void;
  onDelete: () => void;
  onRename: (name: string) => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [val, setVal] = useState(board.name);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (renaming) inputRef.current?.select(); }, [renaming]);

  const commit = () => {
    setRenaming(false);
    if (val.trim() && val.trim() !== board.name) onRename(val.trim());
    else setVal(board.name);
  };

  if (renaming) {
    return (
      <div className="tree-board-item" style={{ paddingLeft: 10 + depth * 4 + 20 }}>
        <div className="tree-board-icon">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>
          </svg>
        </div>
        <input
          ref={inputRef}
          className="tree-board-rename-input"
          value={val}
          onChange={e => setVal(e.target.value)}
          onBlur={commit}
          onKeyDown={e => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setRenaming(false); setVal(board.name); } }}
          onClick={e => e.stopPropagation()}
        />
      </div>
    );
  }

  return (
    <div
      className={`tree-board-item ${active ? 'active' : ''}`}
      style={{ paddingLeft: 10 + depth * 4 + 20 }}
      onClick={e => { e.stopPropagation(); onSelect(); }}
    >
      <div className="tree-board-icon">
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>
        </svg>
      </div>
      <div className="tree-board-label">{board.name}</div>
      <div className="tree-board-actions">
        <button className="tree-board-action-btn" title="Rename" onMouseDown={e=>e.stopPropagation()}
          onClick={e=>{ e.stopPropagation(); setRenaming(true); }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
        </button>
        <button className="tree-board-action-btn danger" title="Delete board" onMouseDown={e=>e.stopPropagation()}
          onClick={e=>{ e.stopPropagation(); if (confirm(`Delete "${board.name}"? This cannot be undone.`)) onDelete(); }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    </div>
  );
}

function BoardList({ projectId, boards, currentBoardId, depth, onSelectBoard, onNewBoard, onDeleteBoard, onRenameBoard }: BoardListProps) {
  return (
    <div className="tree-board-list">
      {boards.map(b => (
        <BoardItem
          key={b.id}
          board={b}
          projectId={projectId}
          active={b.id === currentBoardId}
          depth={depth}
          onSelect={() => onSelectBoard(b.id, projectId)}
          onDelete={() => onDeleteBoard(b.id, projectId)}
          onRename={name => onRenameBoard(b.id, projectId, name)}
        />
      ))}
      <div
        className="tree-board-add"
        style={{ paddingLeft: 10 + depth * 4 + 20 }}
        onClick={e => { e.stopPropagation(); onNewBoard(projectId); }}
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14"/><path d="M5 12h14"/></svg>
        <span>New board</span>
      </div>
    </div>
  );
}

// ---- tree node ----
interface TreeNodeProps {
  node: Project;
  depth: number;
  currentProjectId: string | null;
  currentBoardId: string | null;
  boardsByProject: Record<string, { id: string; name: string }[]>;
  onSelect: (node: Project) => void;
  onSelectBoard: (boardId: string, projectId: string) => void;
  onNewBoard: (projectId: string) => void;
  onDeleteBoard: (boardId: string, projectId: string) => void;
  onRenameBoard: (boardId: string, projectId: string, name: string) => void;
  onContextMenu: (e: React.MouseEvent, node: Project) => void;
  renamingId: string | null;
  onRenameConfirm: (node: Project, name: string, emoji: string) => void;
  onRenameCancel: () => void;
  addingSubId: string | null;
  onAddSubConfirm: (parent: Project, name: string, emoji: string) => void;
  onAddSubCancel: () => void;
}

function TreeNode({
  node, depth, currentProjectId, currentBoardId, boardsByProject,
  onSelect, onSelectBoard, onNewBoard, onDeleteBoard, onRenameBoard, onContextMenu,
  renamingId, onRenameConfirm, onRenameCancel,
  addingSubId, onAddSubConfirm, onAddSubCancel,
}: TreeNodeProps) {
  const [open, setOpen] = useState(true);
  const hasChildren = node.children && node.children.length > 0;
  const isActive = currentProjectId === node.id;
  const isRenaming = renamingId === node.id;
  const isAddingSub = addingSubId === node.id;
  const boards = boardsByProject[node.id] ?? [];
  const hasBoards = boards.length > 0;
  const showBoards = isActive && open;

  const childProps = {
    depth: depth + 1, currentProjectId, currentBoardId, boardsByProject,
    onSelect, onSelectBoard, onNewBoard, onDeleteBoard, onRenameBoard, onContextMenu,
    renamingId, onRenameConfirm, onRenameCancel,
    addingSubId, onAddSubConfirm, onAddSubCancel,
  };

  if (isRenaming) {
    return (
      <div>
        <RenameInline
          node={node}
          onConfirm={(name, emoji) => onRenameConfirm(node, name, emoji)}
          onCancel={onRenameCancel}
        />
        {hasChildren && open && (
          <div className="tree-children">
            {node.children.map(c => (
              <TreeNode key={c.id} node={c} {...childProps}/>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div>
      <div
        className={`tree-item ${isActive ? 'active' : ''}`}
        style={{ paddingLeft: 6 + depth * 14 }}
        onClick={() => {
          if (hasChildren || hasBoards) {
            // First click (not yet active): open. Subsequent click: toggle.
            if (!isActive) setOpen(true);
            else setOpen(o => !o);
          }
          onSelect(node);
        }}
        onContextMenu={e => { e.preventDefault(); onContextMenu(e, node); }}
      >
        <div
          className={`tree-chevron ${open ? 'open' : ''} ${(!hasChildren && !hasBoards) ? 'invisible' : ''}`}
          onClick={e => { e.stopPropagation(); setOpen(o => !o); }}
        >
          <Icon name="chevron" size={12} strokeWidth={2.5}/>
        </div>
        <div className="tree-emoji">{node.emoji}</div>
        <div className="tree-label">{node.name}</div>
        {(() => {
          const total = (node.children?.length ?? 0) + (boardsByProject[node.id]?.length ?? 0);
          return total > 0 ? <div className="tree-count">{total}</div> : null;
        })()}
      </div>

      {/* boards under this project when it's selected */}
      {showBoards && (hasBoards || isActive) && (
        <BoardList
          projectId={node.id}
          boards={boards}
          currentBoardId={currentBoardId}
          depth={depth}
          onSelectBoard={onSelectBoard}
          onNewBoard={onNewBoard}
          onDeleteBoard={onDeleteBoard}
          onRenameBoard={onRenameBoard}
        />
      )}

      {/* sub-project creation inline */}
      {isAddingSub && (
        <div style={{ paddingLeft: 10 + depth * 14 }}>
          <NewProjectInline
            placeholder="Sub-project name"
            onConfirm={(name, emoji) => onAddSubConfirm(node, name, emoji)}
            onCancel={onAddSubCancel}
          />
        </div>
      )}

      {hasChildren && open && (
        <div className="tree-children">
          {node.children.map(c => (
            <TreeNode key={c.id} node={c} {...childProps}/>
          ))}
        </div>
      )}
    </div>
  );
}

// ---- main sidebar ----
interface SidebarProps {
  workspace: Workspace | null;
  projects: Project[];
  currentProjectId: string | null;
  currentBoardId: string | null;
  boardsByProject: Record<string, { id: string; name: string }[]>;
  onSelectProject: (node: Project) => void;
  onSelectBoard: (boardId: string, projectId: string) => void;
  onNewBoard: (projectId: string) => void;
  onDeleteBoard: (boardId: string, projectId: string) => void;
  onRenameBoard: (boardId: string, projectId: string, name: string) => void;
  onNewProject: (name: string, emoji: string) => void;
  onNewSubProject: (parentNode: Project, name: string, emoji: string) => void;
  onRenameProject: (node: Project, name: string, emoji: string) => void;
  onDeleteProject: (node: Project) => void;
  userName: string;
  onLogout: () => void;
  onSettings: () => void;
}

export default function Sidebar({
  workspace, projects, currentProjectId, currentBoardId, boardsByProject,
  onSelectProject, onSelectBoard, onNewBoard, onDeleteBoard, onRenameBoard, onNewProject, onNewSubProject,
  onRenameProject, onDeleteProject, userName, onLogout, onSettings,
}: SidebarProps) {
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [ctxMenu, setCtxMenu] = useState<CtxMenu | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [addingSubId, setAddingSubId] = useState<string | null>(null);

  const filterTree = (nodes: Project[]): Project[] => {
    if (!query) return nodes;
    const q = query.toLowerCase();
    const recurse = (ns: Project[]): Project[] =>
      ns.flatMap(n => {
        const kids = recurse(n.children ?? []);
        const matchProject = n.name.toLowerCase().includes(q);
        const matchBoard = (boardsByProject[n.id] ?? []).some(b => b.name.toLowerCase().includes(q));
        if (matchProject || matchBoard || kids.length) return [{ ...n, children: kids }];
        return [];
      });
    return recurse(nodes);
  };

  const filtered = filterTree(projects);
  const initials = userName.split(' ').map(s => s[0]).join('').toUpperCase().slice(0, 2) || '?';

  const handleCtxMenu = (e: React.MouseEvent, node: Project) => {
    setCtxMenu({ x: e.clientX, y: e.clientY, node });
  };

  const treeNodeCommon = {
    currentProjectId, currentBoardId, boardsByProject,
    onSelectBoard, onNewBoard, onDeleteBoard, onRenameBoard, onContextMenu: handleCtxMenu,
    renamingId,
    onRenameConfirm: (node: Project, name: string, emoji: string) => {
      onRenameProject(node, name, emoji);
      setRenamingId(null);
    },
    onRenameCancel: () => setRenamingId(null),
    addingSubId,
    onAddSubConfirm: (parent: Project, name: string, emoji: string) => {
      onNewSubProject(parent, name, emoji);
      setAddingSubId(null);
    },
    onAddSubCancel: () => setAddingSubId(null),
  };

  return (
    <aside className="sidebar">
      {ctxMenu && (
        <TreeContextMenu
          menu={ctxMenu}
          onRename={node => setRenamingId(node.id)}
          onNewSub={node => setAddingSubId(node.id)}
          onDelete={node => {
            if (confirm(`Delete "${node.name}"? This cannot be undone.`)) onDeleteProject(node);
          }}
          onClose={() => setCtxMenu(null)}
        />
      )}

      <div className="sidebar-header">
        <div className="sidebar-logo">D</div>
        <div className="sidebar-workspace">
          <div className="name">{workspace?.name ?? 'Dotty'}</div>
          <div className="plan">{workspace?.plan ?? 'free'}</div>
        </div>
        <button className="sidebar-header-btn" title="Settings" onClick={onSettings}><Icon name="settings" size={14}/></button>
      </div>

      <div className="sidebar-search">
        <Icon name="search" size={14}/>
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search boards & notes"/>
        {query && (
          <button className="sidebar-search-clear" onClick={() => setQuery('')}>
            <Icon name="x" size={12}/>
          </button>
        )}
      </div>

      <div className="sidebar-section-label">
        <span>Projects</span>
        <button className="sidebar-header-btn" onClick={() => setAdding(true)} title="New project" style={{ width: 18, height: 18 }}>
          <Icon name="plus" size={12} strokeWidth={2.5}/>
        </button>
      </div>

      {adding && (
        <NewProjectInline
          onConfirm={(name, emoji) => { onNewProject(name, emoji); setAdding(false); }}
          onCancel={() => setAdding(false)}
        />
      )}

      <div className="sidebar-tree">
        {filtered.map(n => (
          <TreeNode
            key={n.id} node={n} depth={0}
            onSelect={onSelectProject}
            {...treeNodeCommon}
          />
        ))}
        {query && filtered.length === 0 && (
          <div className="sidebar-empty">No matches for "{query}"</div>
        )}

        {/* Stub sections — visual placeholders for future features */}
        {!query && (
          <div className="sidebar-stub-sections">
            <div className="sidebar-section-label sidebar-stub-label">Shared with you</div>
            <div className="sidebar-stub-empty">Nothing shared yet</div>

            <div className="sidebar-section-label sidebar-stub-label">Trash</div>
            <div className="tree-board-item sidebar-stub-item">
              <div className="tree-board-icon" style={{ opacity: 0.3 }}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                </svg>
              </div>
              <div className="tree-board-label" style={{ opacity: 0.4 }}>Recently deleted</div>
            </div>
          </div>
        )}
      </div>

      <div className="sidebar-footer" onClick={onSettings} title="Settings & account" style={{ cursor: 'pointer' }}>
        <div className="sidebar-avatar">{initials}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="who">{userName}</div>
          <div className="role">Member · you</div>
        </div>
        <div className="sidebar-header-btn sidebar-bell" title="Notifications (coming soon)">
          <Icon name="bell" size={14}/>
        </div>
      </div>
    </aside>
  );
}
