import { getApp, getApps, initializeApp } from 'firebase/app'

const env = import.meta.env
export const useEmulator = env.VITE_USE_AUTH_EMULATOR === 'true'
export const isDev = env.DEV

const primaryConfig = {
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  appId: env.VITE_FIREBASE_APP_ID,
}

const googleConfig = {
  projectId: env.VITE_GOOGLE_FIREBASE_PROJECT_ID,
  apiKey: env.VITE_GOOGLE_FIREBASE_API_KEY,
  authDomain: env.VITE_GOOGLE_FIREBASE_AUTH_DOMAIN,
  appId: env.VITE_GOOGLE_FIREBASE_APP_ID,
}

const hasGoogleConfig = Object.values(googleConfig).some(Boolean)
export const hasLiveGoogleConfig = Object.values(googleConfig).every(Boolean)
if (hasGoogleConfig && !hasLiveGoogleConfig) {
  throw new Error('VITE_GOOGLE_FIREBASE_* の設定をすべて入力してください。')
}

const projectId = primaryConfig.projectId
if (!projectId || !primaryConfig.apiKey || !primaryConfig.authDomain) {
  throw new Error('Firebase の接続設定を確認してください。')
}

const isDemoProject = projectId.startsWith('demo-')
if (useEmulator !== isDemoProject || (env.PROD && useEmulator)) {
  console.error('Firebase project/emulator mismatch', {
    mode: env.MODE,
    projectId,
    useEmulator,
  })
  throw new Error('Firebase のプロジェクトとエミュレータ設定が一致しません。')
}

export const app = getApps().length === 0
  ? initializeApp(primaryConfig)
  : getApp()

export const googleApp = useEmulator && hasLiveGoogleConfig
  ? (getApps().find((candidate) => candidate.name === 'google-account')
    ?? initializeApp(googleConfig, 'google-account'))
  : app
