import { createKeptSwitch } from '@/utils/kept-switch';

const wanted = createKeptSwitch('ai-mini-apps');
/** Whether the user wants mini apps in the plans that an assistant writes. */
export const useWantsMiniApps = wanted.useIsOn;
export const setWantsMiniApps = wanted.set;
