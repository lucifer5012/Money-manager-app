import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.siraj.moneymanager',
  appName: 'My Money Manager',
  webDir: 'capacitor-web',
  server: {
    url: 'https://calm-starburst-39cde2.netlify.app',
    cleartext: false,
  },
  android: {
    backgroundColor: '#0f172a',
    allowMixedContent: false,
  },
};

export default config;
