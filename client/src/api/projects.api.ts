import { api } from './client';
import type { Project, Workspace } from '../types';

export const projectsApi = {
  listWorkspaces: () => api.get<Workspace[]>('/workspaces'),

  createWorkspace: (name: string) =>
    api.post<Workspace>('/workspaces', { name }),

  patchWorkspace: (wsId: string, name: string) =>
    api.patch<Workspace>(`/workspaces/${wsId}`, { name }),

  list: (wsId: string) => api.get<Project[]>(`/workspaces/${wsId}/projects`),

  create: (wsId: string, data: { name: string; emoji?: string; parentId?: string; sortOrder?: number }) =>
    api.post<Project>(`/workspaces/${wsId}/projects`, data),

  patch: (projectId: string, data: { name?: string; emoji?: string; parentId?: string; sortOrder?: number }) =>
    api.patch<Project>(`/projects/${projectId}`, data),

  delete: (projectId: string) => api.delete<void>(`/projects/${projectId}`),
};
