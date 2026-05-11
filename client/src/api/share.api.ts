import { api } from './client';
import type { Board } from '../types';

export const shareApi = {
  enable: (boardId: string) =>
    api.post<{ token: string }>(`/boards/${boardId}/share`),

  disable: (boardId: string) =>
    api.delete<void>(`/boards/${boardId}/share`),

  getPublic: (token: string) =>
    api.get<Board>(`/share/${token}`),
};
