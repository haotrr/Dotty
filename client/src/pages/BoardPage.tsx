import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../store/AuthContext';
import { useHistory } from '../hooks/useHistory';
import { projectsApi } from '../api/projects.api';
import { boardsApi } from '../api/boards.api';
import { cardsApi } from '../api/cards.api';
import { connectionsApi } from '../api/connections.api';
import Canvas from '../components/canvas/Canvas';
import Minimap from '../components/canvas/Minimap';
import Sidebar from '../components/sidebar/Sidebar';
import Topbar from '../components/layout/Topbar';
import AddToolbar from '../components/layout/AddToolbar';
import ZoomControl from '../components/layout/ZoomControl';
import ContextMenu from '../components/modals/ContextMenu';
import ShortcutsPanel from '../components/modals/ShortcutsPanel';
import ShareDialog from '../components/modals/ShareDialog';
import SettingsModal from '../components/modals/SettingsModal';
import { ToastContainer, showToast } from '../components/ui/Toast';
import type { Card, Connection, Viewport, Project, Workspace, ContextMenuItem, BoardPathItem } from '../types';

interface BoardState {
  cards: Card[];
  connections: Connection[];
  name: string;
  parentBoardId?: string | null;
  path?: BoardPathItem[];
}

// debounce helper
function debounce<T extends (...args: Parameters<T>) => void>(fn: T, ms: number) {
  let t: ReturnType<typeof setTimeout>;
  return (...args: Parameters<T>) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export default function BoardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // Theme: 'dark' | 'white' | '' (default cream)
  const [theme, setTheme] = useState(() => localStorage.getItem('dotty_theme') || '');
  const handleThemeChange = (t: string) => {
    setTheme(t);
    localStorage.setItem('dotty_theme', t);
  };

  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  // tracks boards that were fetched from server (not just created locally)
  const serverLoadedBoards = useRef<Set<string>>(new Set());
  // prevents concurrent board listing for same project
  const pendingProjectLoad = useRef<Set<string>>(new Set());

  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [currentBoardId, setCurrentBoardId] = useState<string | null>(null);
  // projectId → list of boards (meta only)
  const [boardsByProject, setBoardsByProject] = useState<Record<string, { id: string; name: string }[]>>({});
  const [boardData, setBoardData, undo, redo] = useHistory<Record<string, BoardState>>({});
  const [viewports, setViewports] = useState<Record<string, Viewport>>({});

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedConnId, setSelectedConnId] = useState<string | null>(null);
  const [autoEditCardId, setAutoEditCardId] = useState<string | null>(null);
  const [lineStyle, setLineStyle] = useState('hand');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; items: ContextMenuItem[] } | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  const board = currentBoardId ? boardData[currentBoardId] : null;
  const cards = board?.cards ?? [];
  const connections = board?.connections ?? [];
  const viewport = (currentBoardId && viewports[currentBoardId]) || { tx: 100, ty: 100, scale: 1 };

  // ---- persist viewport to backend (debounced) ----
  const persistViewport = useCallback(
    debounce((boardId: string, vp: Viewport) => {
      boardsApi.patch(boardId, vp).catch(() => {});
    }, 800),
    []
  );

  // ---- load workspace + projects ----
  useEffect(() => {
    projectsApi.listWorkspaces().then(async wss => {
      let ws = wss[0];
      if (!ws) {
        // 兜底：自动创建 workspace
        ws = await projectsApi.createWorkspace(`${user?.name ?? 'My'}'s Workspace`);
      }
      setWorkspace(ws);
      return projectsApi.list(ws.id).then(setProjects);
    }).catch(() => {});
  }, []);

  // ---- rename workspace ----
  const onRenameWorkspace = useCallback(async (name: string) => {
    if (!workspace) return;
    const updated = await projectsApi.patchWorkspace(workspace.id, name);
    setWorkspace(updated);
  }, [workspace]);

  // ---- load board from server ----
  const loadBoard = useCallback(async (boardId: string, projectId?: string) => {
    if (projectId) setCurrentProjectId(projectId);
    if (serverLoadedBoards.current.has(boardId)) {
      setCurrentBoardId(boardId);
      setSelectedIds([]); setSelectedConnId(null);
      return;
    }
    try {
      const b = await boardsApi.get(boardId);
      if (b.projectId) {
        setCurrentProjectId(b.projectId);
      }
      serverLoadedBoards.current.add(boardId);
      setBoardData(prev => ({
        ...prev,
        [boardId]: { cards: b.cards, connections: b.connections, name: b.name, parentBoardId: b.parentBoardId, path: b.path },
      }), { skipHistory: true });
      setViewports(prev => ({
        ...prev,
        [boardId]: { tx: b.viewportTx ?? 100, ty: b.viewportTy ?? 100, scale: b.viewportScale ?? 1 },
      }));
      setCurrentBoardId(boardId);
      setSelectedIds([]); setSelectedConnId(null);
    } catch (e) { console.error(e); showToast('Failed to load board', 'error'); }
  }, [setBoardData]);

  // ---- select project → load its board list, do NOT auto-navigate or auto-create ----
  const onSelectProject = useCallback(async (node: Project) => {
    if (!workspace) return;
    setCurrentProjectId(node.id);

    if (pendingProjectLoad.current.has(node.id)) return;
    pendingProjectLoad.current.add(node.id);

    try {
      const existing = await boardsApi.listByProject(workspace.id, node.id);
      setBoardsByProject(prev => ({ ...prev, [node.id]: existing.map(b => ({ id: b.id, name: b.name })) }));
      // User must explicitly click a board to navigate — no auto-navigate or auto-create
    } catch (e) { console.error(e); }
    finally { pendingProjectLoad.current.delete(node.id); }
  }, [workspace]);

  // ---- switch to a specific board within a project ----
  const onSelectBoard = useCallback(async (boardId: string, projectId: string) => {
    setCurrentProjectId(projectId);
    await loadBoard(boardId, projectId);
  }, [loadBoard]);

  // ---- new board within a project ----
  const onNewBoard = useCallback(async (projectId: string) => {
    if (!workspace) return;
    const name = `Board ${(boardsByProject[projectId]?.length ?? 0) + 1}`;
    try {
      const b = await boardsApi.create(workspace.id, name, projectId);
      serverLoadedBoards.current.add(b.id);
      setBoardsByProject(prev => ({
        ...prev,
        [projectId]: [...(prev[projectId] ?? []), { id: b.id, name: b.name }],
      }));
      setBoardData(prev => ({
        ...prev,
        [b.id]: { cards: [], connections: [], name: b.name },
      }), { skipHistory: true });
      setViewports(prev => ({ ...prev, [b.id]: { tx: 100, ty: 100, scale: 1 } }));
      setCurrentBoardId(b.id);
      setCurrentProjectId(projectId);
    } catch (e) { console.error(e); }
  }, [workspace, boardsByProject, setBoardData]);

  // ---- delete board from sidebar ----
  const onDeleteBoard = useCallback(async (boardId: string, projectId: string) => {
    try {
      await boardsApi.delete(boardId);
      const remaining = (boardsByProject[projectId] ?? []).filter(b => b.id !== boardId);
      setBoardsByProject(prev => ({
        ...prev,
        [projectId]: (prev[projectId] ?? []).filter(b => b.id !== boardId),
      }));
      if (boardId === currentBoardId) {
        if (remaining.length) {
          await loadBoard(remaining[0].id, projectId);
        } else {
          setCurrentBoardId(null);
        }
      }
    } catch (e) { console.error(e); }
  }, [currentBoardId, boardsByProject, loadBoard]);

  // ---- rename board from sidebar ----
  const onRenameBoard = useCallback(async (boardId: string, projectId: string, name: string) => {
    try {
      await boardsApi.patch(boardId, { name });
      setBoardsByProject(prev => ({
        ...prev,
        [projectId]: (prev[projectId] ?? []).map(b => b.id === boardId ? { ...b, name } : b),
      }));
      setBoardData(prev => {
        const b = prev[boardId];
        if (!b) return prev;
        return { ...prev, [boardId]: { ...b, name } };
      });
    } catch (e) { console.error(e); }
  }, [setBoardData]);

  // ---- new sub-project ----
  const onNewSubProject = useCallback(async (parentNode: Project, name: string, emoji: string) => {
    if (!workspace) return;
    try {
      const p = await projectsApi.create(workspace.id, { name, emoji, parentId: parentNode.id, sortOrder: Date.now() });
      setProjects(prev => {
        const insertChild = (ns: Project[]): Project[] =>
          ns.map(n => n.id === parentNode.id
            ? { ...n, children: [...(n.children ?? []), p] }
            : { ...n, children: insertChild(n.children ?? []) });
        return insertChild(prev);
      });
      setCurrentProjectId(p.id);
      setBoardsByProject(prev => ({ ...prev, [p.id]: [] }));
      // User creates board explicitly — no auto-create
    } catch (e) { console.error(e); }
  }, [workspace]);

  // ---- new project ----
  const onNewProject = useCallback(async (name: string, emoji: string) => {
    if (!workspace) return;
    try {
      const p = await projectsApi.create(workspace.id, { name, emoji, sortOrder: Date.now() });
      setProjects(prev => [...prev, p]);
      setCurrentProjectId(p.id);
      setBoardsByProject(prev => ({ ...prev, [p.id]: [] }));
      // User creates board explicitly — no auto-create
    } catch (e) { console.error(e); }
  }, [workspace]);

  // ---- rename project ----
  const onRenameProject = useCallback(async (node: Project, name: string, emoji: string) => {
    try {
      const updated = await projectsApi.patch(node.id, { name, emoji });
      setProjects(prev => {
        const replaceInTree = (ns: Project[]): Project[] =>
          ns.map(n => n.id === node.id
            ? { ...n, name: updated.name, emoji: updated.emoji }
            : { ...n, children: replaceInTree(n.children ?? []) });
        return replaceInTree(prev);
      });
    } catch (e) { console.error(e); }
  }, []);

  // ---- delete project ----
  const onDeleteProject = useCallback(async (node: Project) => {
    try {
      await projectsApi.delete(node.id);
      setProjects(prev => {
        const removeFromTree = (ns: Project[]): Project[] =>
          ns.filter(n => n.id !== node.id).map(n => ({ ...n, children: removeFromTree(n.children ?? []) }));
        return removeFromTree(prev);
      });
      // if the current board belongs to this project, clear it
      const projectBoards = boardsByProject[node.id] ?? [];
      if (projectBoards.some(b => b.id === currentBoardId)) {
        setCurrentBoardId(null);
      }
    } catch (e) { console.error(e); }
  }, [currentBoardId]);

  // ---- viewport ----
  const onViewportChange = useCallback((vp: Viewport) => {
    if (!currentBoardId) return;
    setViewports(prev => ({ ...prev, [currentBoardId!]: vp }));
    persistViewport(currentBoardId, vp);
  }, [currentBoardId, persistViewport]);

  // ---- card mutations ----
  const onCardUpdate = useCallback((updates: Record<string, Partial<Card>>, opts?: { skipHistory?: boolean }) => {
    if (!currentBoardId) return;
    setBoardData(prev => {
      const b = prev[currentBoardId!];
      if (!b) return prev;
      return { ...prev, [currentBoardId!]: { ...b, cards: b.cards.map(c => updates[c.id] ? { ...c, ...updates[c.id] } : c) } };
    }, opts);
    Object.entries(updates).forEach(([cardId, delta]) => {
      cardsApi.patch(currentBoardId, cardId, delta as Record<string, unknown>).catch(() => {});
    });
  }, [currentBoardId, setBoardData]);

  const onCardSelect = useCallback((id: string, e: React.MouseEvent) => {
    setSelectedConnId(null);
    if (e.shiftKey || e.metaKey) {
      setSelectedIds(prev => prev.includes(id) ? prev.filter(p => p !== id) : [...prev, id]);
    } else if (!selectedIds.includes(id)) {
      setSelectedIds([id]);
    }
  }, [selectedIds]);

  const onSelectMany = useCallback((ids: string[]) => {
    setSelectedConnId(null);
    setSelectedIds(ids);
  }, []);

  const onClearSelection = useCallback(() => {
    setSelectedIds([]);
    setSelectedConnId(null);
  }, []);

  const onCardDelete = useCallback((idOrIds: string | string[]) => {
    if (!currentBoardId) return;
    const ids = Array.isArray(idOrIds) ? idOrIds : [idOrIds];
    setBoardData(prev => {
      const b = prev[currentBoardId!];
      if (!b) return prev;
      return { ...prev, [currentBoardId!]: {
        ...b,
        cards: b.cards.filter(c => !ids.includes(c.id)),
        connections: b.connections.filter(cn => !ids.includes(cn.from) && !ids.includes(cn.to)),
      }};
    });
    setSelectedIds(prev => prev.filter(p => !ids.includes(p)));
    ids.forEach(id => cardsApi.delete(currentBoardId, id).catch(() => {}));
  }, [currentBoardId, setBoardData]);

  const onCardDuplicate = useCallback(async (id: string) => {
    if (!currentBoardId) return;
    try {
      const newCard = await cardsApi.duplicate(currentBoardId, id);
      setBoardData(prev => {
        const b = prev[currentBoardId!];
        if (!b) return prev;
        return { ...prev, [currentBoardId!]: { ...b, cards: [...b.cards, newCard] } };
      });
      setSelectedIds([newCard.id]);
    } catch {}
  }, [currentBoardId, setBoardData]);

  const onAddCard = useCallback(async (type: string, x: number, y: number) => {
    if (!currentBoardId) return;
    try {
      const card = await cardsApi.create(currentBoardId, type, x, y);
      setBoardData(prev => {
        const b = prev[currentBoardId!];
        if (!b) return prev;
        return { ...prev, [currentBoardId!]: { ...b, cards: [...b.cards, card] } };
      });
      setSelectedIds([card.id]);
      setAutoEditCardId(card.id);
      setTimeout(() => setAutoEditCardId(null), 500);
    } catch {}
  }, [currentBoardId, setBoardData]);

  // ---- move card into/out of a column ----
  const onMoveToColumn = useCallback(async (cardId: string, columnId: string | null, containerOrder: number) => {
    if (!currentBoardId) return;
    const patchData: Record<string, unknown> = columnId
      ? { parentCardId: columnId, containerOrder }
      : { clearParent: true };
    cardsApi.patch(currentBoardId, cardId, patchData).catch(() => {});
    setBoardData(prev => {
      const b = prev[currentBoardId!];
      if (!b) return prev;
      return {
        ...prev,
        [currentBoardId!]: {
          ...b,
          cards: b.cards.map(c => c.id === cardId
            ? { ...c, parentCardId: columnId ?? null, containerOrder }
            : c
          ),
        },
      };
    });
  }, [currentBoardId, setBoardData]);

  const onAddConnector = useCallback(async (cn: { from: string; to: string; fromSide: string; toSide: string }) => {
    if (!currentBoardId) return;
    try {
      const conn = await connectionsApi.create(currentBoardId, { ...cn, lineStyle });
      setBoardData(prev => {
        const b = prev[currentBoardId!];
        if (!b) return prev;
        if (b.connections.find(c => c.from === cn.from && c.to === cn.to)) return prev;
        return { ...prev, [currentBoardId!]: { ...b, connections: [...b.connections, conn] } };
      });
    } catch {}
  }, [currentBoardId, lineStyle, setBoardData]);

  const onConnectorUpdate = useCallback((id: string, updates: { label?: string }) => {
    if (!currentBoardId) return;
    setBoardData(prev => {
      const b = prev[currentBoardId!];
      if (!b) return prev;
      return { ...prev, [currentBoardId!]: { ...b, connections: b.connections.map(c => c.id === id ? { ...c, ...updates } : c) } };
    });
    connectionsApi.patch(currentBoardId, id, updates).catch(() => {});
  }, [currentBoardId, setBoardData]);

  const onConnectorDelete = useCallback((id: string, justSelect?: boolean) => {
    if (justSelect) { setSelectedConnId(id); setSelectedIds([]); return; }
    if (!currentBoardId) return;
    setBoardData(prev => {
      const b = prev[currentBoardId!];
      if (!b) return prev;
      return { ...prev, [currentBoardId!]: { ...b, connections: b.connections.filter(c => c.id !== id) } };
    });
    setSelectedConnId(null);
    connectionsApi.delete(currentBoardId, id).catch(() => {});
  }, [currentBoardId, setBoardData]);

  // ---- zoom ----
  const setZoom = useCallback((newScale: number) => {
    const rect = document.querySelector('.canvas-viewport')?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.width / 2, cy = rect.height / 2;
    const wx = (cx - viewport.tx) / viewport.scale, wy = (cy - viewport.ty) / viewport.scale;
    onViewportChange({ scale: newScale, tx: cx - wx * newScale, ty: cy - wy * newScale });
  }, [viewport, onViewportChange]);

  const jumpTo = useCallback((wx: number, wy: number) => {
    const rect = document.querySelector('.canvas-viewport')?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.width / 2, cy = rect.height / 2;
    onViewportChange({ ...viewport, tx: cx - wx * viewport.scale, ty: cy - wy * viewport.scale });
  }, [viewport, onViewportChange]);

  // ---- fit all cards into view ----
  const onFitToContent = useCallback(() => {
    if (!cards.length) return;
    const rect = document.querySelector('.canvas-viewport')?.getBoundingClientRect();
    if (!rect) return;
    const pad = 80;
    const minX = Math.min(...cards.map(c => c.x));
    const minY = Math.min(...cards.map(c => c.y));
    const maxX = Math.max(...cards.map(c => c.x + c.w));
    const maxY = Math.max(...cards.map(c => c.y + c.h));
    const contentW = maxX - minX + pad * 2;
    const contentH = maxY - minY + pad * 2;
    const scale = Math.min(1, Math.min(rect.width / contentW, rect.height / contentH));
    const tx = (rect.width  - contentW * scale) / 2 - (minX - pad) * scale;
    const ty = (rect.height - contentH * scale) / 2 - (minY - pad) * scale;
    onViewportChange({ scale, tx, ty });
  }, [cards, onViewportChange]);

  // ---- open board card → navigate to linked board ----
  const onOpenBoard = useCallback(async (cardId: string) => {
    if (!currentBoardId || !workspace || !currentProjectId) return;
    const card = cards.find(c => c.id === cardId);
    if (!card) return;
    if (card.linkedBoardId) {
      // Already linked — navigate
      await loadBoard(card.linkedBoardId as string, currentProjectId);
    } else {
      // Create a new board linked to this card, nested under the current board
      try {
        const name = (card.name as string) || 'New board';
        const b = await boardsApi.create(workspace.id, name, currentProjectId, currentBoardId);
        serverLoadedBoards.current.add(b.id);
        setBoardsByProject(prev => ({
          ...prev,
          [currentProjectId]: [...(prev[currentProjectId] ?? []), { id: b.id, name: b.name }],
        }));
        // Patch card to store linkedBoardId
        await cardsApi.patch(currentBoardId, cardId, { linkedBoardId: b.id });
        // Update local state
        setBoardData(prev => {
          const brd = prev[currentBoardId!];
          if (!brd) return prev;
          return {
            ...prev,
            [currentBoardId!]: {
              ...brd,
              cards: brd.cards.map(c => c.id === cardId ? { ...c, linkedBoardId: b.id } : c),
            },
          };
        });
        // Build path: ancestors of current board + current board
        const currentBoardState = boardData[currentBoardId!];
        const newPath: BoardPathItem[] = [
          ...(currentBoardState?.path ?? []),
          { id: currentBoardId!, name: currentBoardState?.name ?? '' },
        ];
        setBoardData(prev => ({
          ...prev,
          [b.id]: { cards: [], connections: [], name: b.name, parentBoardId: currentBoardId, path: newPath },
        }), { skipHistory: true });
        setViewports(prev => ({ ...prev, [b.id]: { tx: 100, ty: 100, scale: 1 } }));
        setCurrentBoardId(b.id);
        setCurrentProjectId(currentProjectId);
      } catch (e) { console.error(e); }
    }
  }, [currentBoardId, workspace, currentProjectId, cards, loadBoard, setBoardData, setBoardsByProject]);

  // ---- keyboard ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const isEditable = (e.target as HTMLElement).closest('[contenteditable="true"]') || (e.target as HTMLElement).matches('input, textarea');
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (isEditable) return;
        e.preventDefault();
        if (e.shiftKey) redo(); else undo();
        return;
      }
      // ⌘K — focus sidebar search
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchInput = document.querySelector<HTMLInputElement>('.sidebar-search input');
        if (searchInput) { searchInput.focus(); searchInput.select(); }
        return;
      }
      if (isEditable) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedConnId) onConnectorDelete(selectedConnId);
        else if (selectedIds.length) onCardDelete(selectedIds);
      }
      if (e.key === 'Escape') { onClearSelection(); setContextMenu(null); setShortcutsOpen(false); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        if (selectedIds.length === 1) onCardDuplicate(selectedIds[0]);
      }
      if (e.key === '?' || (e.shiftKey && e.key === '/')) setShortcutsOpen(o => !o);
      if (e.key === 'f' || e.key === 'F') onFitToContent();
      // 全选
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedIds(cards.map(c => c.id));
        return;
      }
      // 快速添加卡片 N/T/I/L/C/B
      const typeMap: Record<string, string> = { n: 'note', t: 'todo', i: 'image', l: 'link', c: 'column', b: 'board' };
      const cardType = typeMap[e.key.toLowerCase()];
      if (cardType && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        const rect = document.querySelector('.canvas-viewport')?.getBoundingClientRect();
        if (rect) onAddCard(cardType, (rect.width / 2 - viewport.tx) / viewport.scale, (rect.height / 2 - viewport.ty) / viewport.scale);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedIds, selectedConnId, cards, viewport, undo, redo, onAddCard, onCardDelete, onConnectorDelete, onCardDuplicate, onClearSelection, onFitToContent]);

  // ---- context menu ----
  const onCanvasContextMenu = useCallback((e: React.MouseEvent, cardId: string | null) => {
    e.preventDefault(); e.stopPropagation();
    if (cardId) {
      const ids = selectedIds.includes(cardId) ? selectedIds : [cardId];
      if (!selectedIds.includes(cardId)) setSelectedIds(ids);
      setContextMenu({ x: e.clientX, y: e.clientY, items: [
        { label: 'Duplicate', icon: 'duplicate', shortcut: '⌘D', onClick: () => ids.forEach(id => onCardDuplicate(id)) },
        { sep: true },
        { label: 'Delete', icon: 'trash', shortcut: '⌫', danger: true, onClick: () => onCardDelete(ids) },
      ]});
    } else {
      const rect = document.querySelector('.canvas-viewport')?.getBoundingClientRect();
      if (!rect) return;
      const wx = (e.clientX - rect.left - viewport.tx) / viewport.scale;
      const wy = (e.clientY - rect.top - viewport.ty) / viewport.scale;
      setContextMenu({ x: e.clientX, y: e.clientY, items: [
        { label: 'New note',   icon: 'note',   onClick: () => onAddCard('note',   wx, wy) },
        { label: 'New to-do',  icon: 'todo',   onClick: () => onAddCard('todo',   wx, wy) },
        { label: 'New image',  icon: 'image',  onClick: () => onAddCard('image',  wx, wy) },
        { label: 'New link',   icon: 'link',   onClick: () => onAddCard('link',   wx, wy) },
        { sep: true },
        { label: 'New column', icon: 'column', onClick: () => onAddCard('column', wx, wy) },
        { label: 'New board',  icon: 'board',  onClick: () => onAddCard('board',  wx, wy) },
        { sep: true },
        { label: 'Select all', icon: 'grid', shortcut: '⌘A', onClick: () => setSelectedIds(cards.map(c => c.id)) },
      ]});
    }
  }, [selectedIds, cards, viewport, onAddCard, onCardDelete, onCardDuplicate]);

  // find current project node for breadcrumb
  const findProject = (nodes: Project[], id: string | null): Project | null => {
    if (!id) return null;
    for (const n of nodes) {
      if (n.id === id) return n;
      const found = findProject(n.children ?? [], id);
      if (found) return found;
    }
    return null;
  };
  const currentProject = findProject(projects, currentProjectId);

  const crumbs = currentBoardId && board
    ? [
        { id: workspace?.id ?? '', name: workspace?.name ?? 'Workspace', onClick: () => { setCurrentBoardId(null); } },
        ...(currentProject ? [{ id: currentProject.id, name: `${currentProject.emoji} ${currentProject.name}`, onClick: () => onSelectProject(currentProject) }] : []),
        ...(board.path ?? []).map(p => ({
          id: p.id,
          name: p.name,
          onClick: () => loadBoard(p.id, currentProjectId ?? undefined),
        })),
        { id: currentBoardId, name: board.name },
      ]
    : [{ id: '', name: workspace?.name ?? 'Dotty' }];

  const addCardCenter = (type: string) => {
    const rect = document.querySelector('.canvas-viewport')?.getBoundingClientRect();
    if (!rect) return;
    onAddCard(type, (rect.width / 2 - viewport.tx) / viewport.scale, (rect.height / 2 - viewport.ty) / viewport.scale);
  };

  const sidebarCommon = {
    workspace, projects,
    currentProjectId, currentBoardId,
    boardsByProject,
    onSelectProject, onSelectBoard, onNewBoard, onDeleteBoard, onRenameBoard, onNewProject, onNewSubProject,
    onRenameProject, onDeleteProject,
    userName: user?.name ?? '',
    onLogout: () => { logout(); navigate('/login'); },
    onSettings: () => setSettingsOpen(true),
  };

  const settingsModal = workspace && user ? (
    <SettingsModal
      open={settingsOpen}
      onClose={() => setSettingsOpen(false)}
      workspace={workspace}
      user={user}
      onRenameWorkspace={onRenameWorkspace}
      onLogout={() => { logout(); navigate('/login'); }}
      theme={theme}
      onThemeChange={handleThemeChange}
    />
  ) : null;

  if (!currentBoardId || !board) {
    const selectedProject = findProject(projects, currentProjectId);
    return (
      <div className="app" data-theme={theme || undefined}>
        <Sidebar {...sidebarCommon}/>
        <div className="main welcome-screen">
          {selectedProject ? (
            <>
              <div className="welcome-logo">{selectedProject.emoji}</div>
              <div className="welcome-title">{selectedProject.name}</div>
              <div className="welcome-sub">No boards yet. Create your first board from the sidebar.</div>
              <button className="welcome-new-board" onClick={() => onNewBoard(selectedProject.id)}>+ New Board</button>
            </>
          ) : (
            <>
              <div className="welcome-logo">D</div>
              <div className="welcome-title">Select a board to get started</div>
              <div className="welcome-sub">Choose a project from the sidebar or create a new one with <kbd>+</kbd></div>
            </>
          )}
        </div>
        {settingsModal}
        <ToastContainer/>
      </div>
    );
  }

  return (
    <div className="app" data-theme={theme || undefined} onClick={() => onClearSelection()}>
      <Sidebar {...sidebarCommon} currentBoardId={currentBoardId} />
      <div className="main">
        <Topbar
          crumbs={crumbs} onUndo={undo} onRedo={redo}
          boardName={board.name}
          onRenameBoard={async (name) => {
            if (currentBoardId && currentProjectId) {
              await onRenameBoard(currentBoardId, currentProjectId, name);
            }
          }}
          onShare={() => setShareOpen(true)} onShortcuts={() => setShortcutsOpen(true)}
        />
        <Canvas
          cards={cards} connections={connections} viewport={viewport}
          selectedIds={selectedIds} selectedConnId={selectedConnId} lineStyle={lineStyle}
          autoEditCardId={autoEditCardId}
          onViewportChange={onViewportChange} onCardUpdate={onCardUpdate}
          onCardSelect={onCardSelect} onSelectMany={onSelectMany}
          onCardDelete={onCardDelete} onCardDuplicate={id => { onCardDuplicate(id); }}
          onAddCard={onAddCard} onAddConnector={onAddConnector}
          onConnectorDelete={onConnectorDelete} onConnectorUpdate={onConnectorUpdate}
          onOpenBoard={onOpenBoard} onMoveToColumn={onMoveToColumn}
          onClearSelection={onClearSelection} onContextMenu={onCanvasContextMenu}
        />
        <Minimap cards={cards} viewport={viewport} onJump={jumpTo}/>
        <ZoomControl viewport={viewport} setZoom={setZoom} lineStyle={lineStyle} setLineStyle={setLineStyle}
          onFitToContent={onFitToContent} onShortcuts={() => setShortcutsOpen(true)}/>
        <AddToolbar onAdd={addCardCenter}/>
      </div>

      <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)}/>
      <ShortcutsPanel open={shortcutsOpen} onClose={() => setShortcutsOpen(false)}/>
      <ShareDialog open={shareOpen} onClose={() => setShareOpen(false)} boardName={board.name} boardId={currentBoardId}/>
      {settingsModal}
      <ToastContainer/>
    </div>
  );
}
