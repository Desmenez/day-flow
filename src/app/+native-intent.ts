import { announceShare, isShareLink } from '@/features/files/incoming-share';

/** Handles what other apps send, which isn't a screen. Other links open as usual. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  if (!isShareLink(path)) return path;
  announceShare();
  // Without a path, the open screen stays, with anything the user is writing there.
  return initial ? '/' : '';
}
