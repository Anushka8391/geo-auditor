import { fetchTextResource, isValidHttpUrl } from '@/lib/auditHelpers';

export async function fetchWebsite(url: string): Promise<string> {
  if (!isValidHttpUrl(url)) {
    throw new Error('The "url" field must start with http:// or https://.');
  }

  return fetchTextResource(url);
}