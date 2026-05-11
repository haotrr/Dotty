import { api } from './client';

export interface OGMeta {
  title: string;
  description: string;
  image: string;
  favicon: string;
  domain: string;
}

export const ogApi = {
  fetch: (url: string) =>
    api.get<OGMeta>(`/og?url=${encodeURIComponent(url)}`),
};
