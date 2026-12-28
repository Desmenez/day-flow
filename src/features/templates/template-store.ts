import { randomUUID } from 'expo-crypto';

import { db } from '@/db/client';
import { createTemplateRepository } from '@/db/repositories/template-repository';

export const templateRepository = createTemplateRepository(db, { createId: randomUUID });
