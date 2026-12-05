import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.example.buckshotroulette',
  appName: 'Buckshot Roulette',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: true, // REQUIRED for ws:// to local ESP32
  },
};

export default config;