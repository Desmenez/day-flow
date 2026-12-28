import { db } from '@/db/client';
import { createSettingsRepository } from '@/db/repositories/settings-repository';

export const settingsRepository = createSettingsRepository(db);
