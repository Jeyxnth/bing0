import { useEffect, useState } from 'react'
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth'
import { FirebaseError } from 'firebase/app'
import { auth, firebaseEnabled } from './lib/firebase'

export type AuthState = { status: 'loading' } | { status: 'out' } | { status: 'in'; user: User } | { status: 'disabled' }

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>(firebaseEnabled ? { status: 'loading' } : { status: 'disabled' })
  useEffect(() => {
    if (!auth) return
    getRedirectResult(auth).catch(() => {
      /* a failed redirect leaves the visitor signed out, which the UI already shows */
    })
    return onAuthStateChanged(auth, (user) => setState(user ? { status: 'in', user } : { status: 'out' }))
  }, [])
  return state
}

export async function signIn(): Promise<string | null> {
  if (!auth) return 'Sign-in is not set up on this site yet.'
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  try {
    await signInWithPopup(auth, provider)
    return null
  } catch (e) {
    const code = e instanceof FirebaseError ? e.code : ''
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return null
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
      await signInWithRedirect(auth, provider)
      return null
    }
    if (code === 'auth/network-request-failed') return "Couldn't reach Google. Check your connection and try again."
    return "Sign-in didn't finish. Try again."
  }
}

export function signOut(): Promise<void> {
  return auth ? fbSignOut(auth) : Promise.resolve()
}
