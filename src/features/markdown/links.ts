/** Web, email and phone links only, so a document can't open other apps or run scripts. */
export function isSafeLink(url: string): boolean {
  return /^(https?:\/\/|mailto:|tel:)/i.test(url.trim());
}

/** Images we can load. Files next to the document can't be shown until they can be imported. */
export function isRemoteImage(url: string): boolean {
  return /^https:\/\//i.test(url.trim());
}
