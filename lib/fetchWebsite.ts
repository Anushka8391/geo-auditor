import { safeFetch, type SafeFetchResult } from '@/lib/safeFetch';

export async function fetchWebsite(url: string): Promise<SafeFetchResult> {
  return safeFetch(url);
}
