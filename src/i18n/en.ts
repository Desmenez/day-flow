export const en = {
  'tabs.today': 'Today',
  'tabs.calendar': 'Calendar',
  'tabs.library': 'Library',
  'tabs.settings': 'Settings',

  'today.empty.title': 'Nothing planned today',
  'today.empty.body': 'Activities you schedule will appear here in time order.',
  'calendar.empty.title': 'Your calendar is empty',
  'calendar.empty.body': 'Scheduled activities will appear here by day, week and month.',
  'library.empty.title': 'No templates yet',
  'library.empty.body': 'Recipes, workouts and routines you want to reuse will be kept here.',

  'settings.appearance': 'Appearance',
  'settings.theme.system': 'Match device',
  'settings.theme.light': 'Light',
  'settings.theme.dark': 'Dark',
  'settings.theme.saveFailed': "Your theme choice couldn't be saved. Try again.",
  'settings.about': 'About',
  'settings.version': 'Version',
  'settings.timeZone': 'Time zone',

  'startup.error.title': "Dayflow couldn't open your data",
  'startup.error.body': 'Your data has not been deleted. Try again, or restart the app.',
  'startup.error.retry': 'Try again',
} as const;

export type TranslationKey = keyof typeof en;
