export interface User {
  id: string;
  name: string;
  email: string;
  theme: string;
}

export interface Workspace {
  id: string;
  name: string;
  plan: string;
}

export interface Project {
  id: string;
  workspaceId: string;
  parentId: string | null;
  name: string;
  emoji: string;
  sortOrder: number;
  children: Project[];
}

export interface BoardPathItem {
  id: string;
  name: string;
}

export interface Board {
  id: string;
  projectId: string | null;
  parentBoardId?: string | null;
  path?: BoardPathItem[];
  name: string;
  viewportTx: number;
  viewportTy: number;
  viewportScale: number;
  cards: Card[];
  connections: Connection[];
}

export interface Card {
  id: string;
  boardId: string;
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
  sortOrder: number;
  linkedBoardId?: string;
  parentCardId?: string | null;
  containerOrder?: number;
  // card_data fields merged at top level
  [key: string]: unknown;
}

export interface Connection {
  id: string;
  boardId: string;
  from: string;
  to: string;
  fromSide: string;
  toSide: string;
  label?: string;
  lineStyle: string;
}

export interface Viewport {
  tx: number;
  ty: number;
  scale: number;
}

export interface ContextMenuItem {
  label?: string;
  icon?: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  sep?: boolean;
  onClick?: () => void;
}
