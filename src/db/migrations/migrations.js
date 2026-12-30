// This file is required for Expo/React Native SQLite migrations - https://orm.drizzle.team/quick-sqlite/expo

import journal from './meta/_journal.json';
import m0000 from './0000_create_app_settings.sql';
import m0001 from './0001_create_templates.sql';
import m0002 from './0002_seed_default_categories.sql';
import m0003 from './0003_create_activities.sql';
import m0004 from './0004_add_planned_time.sql';
import m0005 from './0005_add_reminder.sql';
import m0006 from './0006_add_recurrence.sql';
import m0007 from './0007_add_photos.sql';
import m0008 from './0008_add_mini_app_entries.sql';
import m0009 from './0009_add_events.sql';
import m0010 from './0010_add_alarms.sql';
import m0011 from './0011_add_family_and_fun.sql';
import m0012 from './0012_add_more_categories.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004,
m0005,
m0006,
m0007,
m0008,
m0009,
m0010,
m0011,
m0012
    }
  }
  