/**
 * With DAYFLOW_TEST set, builds "Dayflow Test": a separate app with its own data, for trying
 * new work without touching the installed one. See docs/DEVELOPMENT.md.
 */
module.exports = ({ config }) => {
  if (!process.env.DAYFLOW_TEST) return config;
  const { android } = config;
  return {
    ...config,
    name: 'Dayflow Test',
    scheme: 'dayflow-test',
    android: {
      ...android,
      package: `${android.package}.test`,
      adaptiveIcon: { ...android.adaptiveIcon, backgroundColor: '#B04E14' },
    },
  };
};
