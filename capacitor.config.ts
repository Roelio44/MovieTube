import { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.codeonthego.app',
  appName: 'Code On The Go',
  webDir: 'dist',
  server: {
    androidScheme: 'https'
  }
};

export default config;
