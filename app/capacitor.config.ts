import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.alex.tracker',
  appName: 'alex-tracker',
  webDir: 'dist',
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon',
    },
    BackgroundGeolocation: {
      // configured in code via watcher options
    },
  },
};

export default config;
