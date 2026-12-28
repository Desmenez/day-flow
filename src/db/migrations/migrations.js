import journal from './meta/_journal.json';
import m0000 from './0000_create_app_settings.sql';
import m0001 from './0001_create_templates.sql';
import m0002 from './0002_seed_default_categories.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002
    }
  }
  