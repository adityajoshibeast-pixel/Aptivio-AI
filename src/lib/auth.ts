import { FirebaseError } from "firebase/app";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
  type User,
} from "firebase/auth";
import { getFirebaseAuth, googleProvider } from "@/lib/firebase";

export interface RegisterEmailParams {
  email: string;
  password: string;
  fullName: string;
}

export interface LoginEmailParams {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export async function registerWithEmail({
  email,
  password,
  fullName,
}: RegisterEmailParams): Promise<User> {
  const auth = getFirebaseAuth();
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, {
    displayName: fullName.trim(),
  });
  await sendEmailVerification(credential.user);
  return credential.user;
}

export async function loginWithEmail({
  email,
  password,
  rememberMe = false,
}: LoginEmailParams): Promise<User> {
  const auth = getFirebaseAuth();
  await setPersistence(
    auth,
    rememberMe ? browserLocalPersistence : browserSessionPersistence
  );
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function loginWithGoogle(): Promise<User> {
  const auth = getFirebaseAuth();
  await setPersistence(auth, browserLocalPersistence);
  const credential = await signInWithPopup(auth, googleProvider);
  return credential.user;
}

export async function resendVerificationEmail(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  await sendPasswordResetEmail(auth, email);
}

export async function verifyResetCode(oobCode: string): Promise<string> {
  const auth = getFirebaseAuth();
  return verifyPasswordResetCode(auth, oobCode);
}

export async function completePasswordReset(
  oobCode: string,
  newPassword: string
): Promise<void> {
  const auth = getFirebaseAuth();
  await confirmPasswordReset(auth, oobCode, newPassword);
}

export async function updateFirebaseDisplayName(
  user: User,
  displayName: string
): Promise<void> {
  await updateProfile(user, { displayName: displayName.trim() });
}

export async function logout(): Promise<void> {
  const auth = getFirebaseAuth();
  await signOut(auth);
}

export function getFirebaseAuthErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case "auth/email-already-in-use":
        return "An account with this email address already exists.";
      case "auth/invalid-email":
        return "Please enter a valid email address.";
      case "auth/weak-password":
        return "Your password is too weak. Please choose a stronger password.";
      case "auth/user-not-found":
      case "auth/wrong-password":
      case "auth/invalid-credential":
        return "Invalid email or password. Please check your credentials and try again.";
      case "auth/user-disabled":
        return "This account has been disabled. Please contact support.";
      case "auth/too-many-requests":
        return "Too many unsuccessful attempts. Please wait a moment and try again.";
      case "auth/popup-closed-by-user":
        return "Sign-in popup was closed before completing authentication.";
      case "auth/popup-blocked":
        return "Sign-in popup was blocked by your browser. Please allow popups and try again.";
      case "auth/operation-not-allowed":
        return "This sign-in method is not enabled in Firebase Console yet. Please enable it under Authentication → Sign-in method.";
      case "auth/unauthorized-domain":
        return "This domain is not authorized for Firebase Authentication. Add it under Authentication → Settings → Authorized domains.";
      case "auth/expired-action-code":
      case "auth/invalid-action-code":
        return "This password reset link is invalid or has expired. Please request a new one.";
      case "auth/network-request-failed":
        return "Network error. Please check your internet connection and try again.";
      default:
        return "Authentication failed. Please try again.";
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "An unexpected authentication error occurred.";
}
