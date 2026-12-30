import { Platform } from 'react-native';

/** Its battery setting deletes the reminders of an app that isn't open (decision 32). */
export const isVivo = Platform.OS === 'android' && /^vivo$/i.test(Platform.constants.Manufacturer);
