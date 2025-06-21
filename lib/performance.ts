// lib/performance.ts

import { unstable_cache } from 'next/cache';

// Next.js data cache wrapper
export const cachedScheduleParse = unstable_cache(
  async (fileUrl: string) => {
    // Expensive parsing operation
    const response = await fetch(fileUrl);
    const buffer = await response.arrayBuffer();
    return parseXER(new Uint8Array(buffer));
  },
  ['schedule-parse'],
  {
    revalidate: 3600, // 1 hour
    tags: ['schedule'],
  }
);

// Request deduplication for concurrent requests
const requestCache = new Map<string, Promise<any>>();

export async function dedupeRequest<T>(
  key: string,
  fn: () => Promise<T>
): Promise<T> {
  if (requestCache.has(key)) {
    return requestCache.get(key)!;
  }

  const promise = fn().finally(() => {
    requestCache.delete(key);
  });

  requestCache.set(key, promise);
  return promise;
}