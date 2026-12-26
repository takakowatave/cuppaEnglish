import type { CapacitorConfig } from '@capacitor/cli'

// RootLink と違い server.url は使わない。out/ をアプリに同梱してオフラインで動かす。
// appId はストア登録後は変えられないので、確定してから `npx cap add ios` / `npx cap add android` する。
const config: CapacitorConfig = {
  appId: 'app.cuppaenglish',
  appName: 'Cuppa English',
  webDir: 'out',
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#98bdc9',
      splashFullScreen: true,
    },
  },
}

export default config
