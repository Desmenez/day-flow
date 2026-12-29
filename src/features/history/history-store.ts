import { activityRepository, repeats } from '@/features/activities/activity-store';

import { createRoutineReader } from './routines';

export const routines = createRoutineReader(activityRepository, repeats);
