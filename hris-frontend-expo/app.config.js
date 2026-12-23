const baseConfig = require('./app.json');

module.exports = () => {
  const isDemo = process.env.EXPO_PUBLIC_DEMO_MODE === 'true';
  return {
    ...baseConfig.expo,
    experiments: {
      ...(baseConfig.expo.experiments || {}),
      ...(isDemo ? { baseUrl: '/myhris' } : {}),
    },
  };
};
