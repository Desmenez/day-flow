import { createKeptSwitch } from '@/utils/kept-switch';

const wanted = createKeptSwitch('ai-online');
/** Whether the user wants online parts in the plans that an assistant writes. */
export const useWantsOnline = wanted.useIsOn;
export const setWantsOnline = wanted.set;
