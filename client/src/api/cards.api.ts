import { api } from './client';
import type { Card } from '../types';

export const cardsApi = {
  create: (boardId: string, type: string, x: number, y: number) =>
    api.post<Card>(`/boards/${boardId}/cards`, { type, x, y }),

  patch: (boardId: string, cardId: string, data: Record<string, unknown>) =>
    api.patch<void>(`/boards/${boardId}/cards/${cardId}`, data),

  batchPatch: (boardId: string, items: { id: string; x: number; y: number }[]) =>
    api.patch<void>(`/boards/${boardId}/cards`, items),

  duplicate: (boardId: string, cardId: string) =>
    api.post<Card>(`/boards/${boardId}/cards/${cardId}/duplicate`),

  delete: (boardId: string, cardId: string) =>
    api.delete<void>(`/boards/${boardId}/cards/${cardId}`),
};
