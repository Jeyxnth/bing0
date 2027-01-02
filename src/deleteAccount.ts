import { GoogleAuthProvider, deleteUser, reauthenticateWithPopup } from 'firebase/auth'
import { FirebaseError } from 'firebase/app'
import { clearIndexedDbPersistence, terminate } from 'firebase/firestore'
import { auth, db } from './lib/firebase'
import { deleteAllCards } from './lib/remote'

/**
 * Delete every card, every shared copy, then the sign-in itself.
 * Confirms with Google first, so the account can't be left without its data but still signed in.
 * `done` once everything is gone; `error` is a message to show, or null when the user closed the Google window.
 */
export async function deleteAccount(): Promise<{ done: boolean; error: string | null }> {
  const user = auth?.currentUser
  if (!auth || !user || !db) return { done: false, error: 'You need to be signed in to delete your account.' }
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account', login_hint: user.email ?? '' })
  // Emulator builds only: browser tests can't open Google's window, so they skip this step. Removed from real builds.
  const skip = import.meta.env.VITE_USE_EMULATORS === 'true' && '__emulatorSkipReauth' in window
  try {
    if (!skip) await reauthenticateWithPopup(user, provider)
  } catch (e) {
    const code = e instanceof FirebaseError ? e.code : ''
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return { done: false, error: null }
    if (code === 'auth/popup-blocked') return { done: false, error: 'Your browser blocked the Google window. Allow pop-ups for this site and try again.' }
    if (code === 'auth/user-mismatch') return { done: false, error: 'Choose the Google account you signed in with.' }
    if (code === 'auth/network-request-failed') return { done: false, error: "Couldn't reach Google. Check your connection and try again." }
    return { done: false, error: "Couldn't confirm with Google. Try again." }
  }
  try {
    await deleteAllCards(user.uid)
  } catch {
    return { done: false, error: "Couldn't delete your cards. Nothing was removed from your account. Check your connection and try again." }
  }
  try {
    await deleteUser(user)
  } catch {
    return { done: false, error: 'Your cards are deleted, but the sign-in could not be removed. Try again.' }
  }
  // Clear this browser's offline copy of the account's data.
  try {
    await terminate(db)
    await clearIndexedDbPersistence(db)
  } catch {
    /* the data in the account is already gone */
  }
  return { done: true, error: null }
}
