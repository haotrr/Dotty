import { api } from './client';
import type { User } from '../types';

interface AuthResp {
  token: string;
  user: User;
}

export const authApi = {
  register: (name: string, email: string, password: string) =>
    api.post<AuthResp>('/auth/register', { name, email, password }),

  login: (email: string, password: string) =>
    api.post<AuthResp>('/auth/login', { email, password }),

  me: () => api.get<User>('/auth/me'),
};
