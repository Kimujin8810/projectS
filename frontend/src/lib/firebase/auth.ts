import { app, googleApp, useEmulator } from "@/lib/firebase/init";

import {
  browserSessionPersistence,
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  signInWithCredential,
  setPersistence,
  signInWithPopup,
  signOut,
} from 'firebase/auth'

export const auth = getAuth(app)
export const googleAuth = getAuth(googleApp)
auth.languageCode = 'ja'
googleAuth.languageCode = 'ja'
if (useEmulator) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099',{
    disableWarnings: true,
  })
}

const authInstances = [...new Set([auth, googleAuth])]
export const authReady = Promise.all(authInstances.map((instance) =>
  setPersistence(instance, browserSessionPersistence).then(() => instance.authStateReady()),
))

export const loginWithTestGoogleUser = () => {
  const token = JSON.stringify({
    sub: 'projectS-local-user',
    email: 'test-google-user@example.com',
    email_verified: true,
    name: 'テスト用 Google ユーザー',
  })
  return signInWithCredential(auth, GoogleAuthProvider.credential(token))
}

export const loginWithGoogle = () => {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ hl: 'ja' })
  return signInWithPopup(googleAuth, provider)
}
export const logout = () => Promise.all(authInstances.map((instance) => signOut(instance)))
