import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.movietube.app',
  appName: 'MovieTube',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
