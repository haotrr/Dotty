import { api } from './client';
import type { Connection } from '../types';

export const connectionsApi = {
  create: (boardId: string, data: {
    from: string; to: string; fromSide: string; toSide: string; lineStyle?: string;
  }) => api.post<Connection>(`/boards/${boardId}/connections`, data),

  patch: (boardId: string, connId: string, data: { label?: string; lineStyle?: string }) =>
    api.patch<void>(`/boards/${boardId}/connections/${connId}`, data),

  delete: (boardId: string, connId: string) =>
    api.delete<void>(`/boards/${boardId}/connections/${connId}`),
};
