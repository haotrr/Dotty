import { api } from './client';
import type { Board, Viewport } from '../types';

// Minimal board list item (no cards/connections)
interface BoardMeta { id: string; name: string; projectId: string | null; }

export const boardsApi = {
  get: (boardId: string) => api.get<Board>(`/boards/${boardId}`),

  listByProject: (wsId: string, projectId: string) =>
    api.get<BoardMeta[]>(`/workspaces/${wsId}/boards?projectId=${projectId}`),

  create: (wsId: string, name: string, projectId?: string, parentBoardId?: string) =>
    api.post<Board>(`/workspaces/${wsId}/boards`, { name, projectId, parentBoardId }),

  patch: (boardId: string, data: Partial<{ name: string } & Viewport>) =>
    api.patch<void>(`/boards/${boardId}`, {
      name: data.name,
      viewportTx: data.tx,
      viewportTy: data.ty,
      viewportScale: data.scale,
    }),

  delete: (boardId: string) => api.delete<void>(`/boards/${boardId}`),
};
