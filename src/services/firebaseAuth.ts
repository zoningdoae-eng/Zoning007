import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';

export interface FirebaseEnvStatus {
  isConfigured: boolean;
  adminEmails: string[];
}

function getEnv(): Record<string, string | undefined> {
  return (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
}

export function getFirebaseEnvStatus(): FirebaseEnvStatus {
  const env = getEnv();
  const apiKey = (env.VITE_FIREBASE_API_KEY || '').trim();
  const authDomain = (env.VITE_FIREBASE_AUTH_DOMAIN || '').trim();
  const projectId = (env.VITE_FIREBASE_PROJECT_ID || '').trim();
  const appId = (env.VITE_FIREBASE_APP_ID || '').trim();

  const adminEmails = (env.VITE_ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  const isConfigured = Boolean(apiKey && authDomain && projectId && appId);
  return { isConfigured, adminEmails };
}

let cachedAuth: Auth | null = null;
let loggedDisabled = false;

export function getFirebaseAuthInstance(): Auth | null {
  const status = getFirebaseEnvStatus();
  if (!status.isConfigured) {
    if (!loggedDisabled) {
      loggedDisabled = true;
      console.info(
        '[DOAE Hotspot Admin] ยังไม่ได้ตั้งค่า VITE_FIREBASE_API_KEY — ปิดโหมดแก้ไขแหล่งข้อมูลอัตโนมัติ (Dashboard สาธารณะใช้งานได้ปกติ)'
      );
    }
    return null;
  }

  if (cachedAuth) return cachedAuth;

  const env = getEnv();
  const firebaseConfig = {
    apiKey: env.VITE_FIREBASE_API_KEY!.trim(),
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN!.trim(),
    projectId: env.VITE_FIREBASE_PROJECT_ID!.trim(),
    appId: env.VITE_FIREBASE_APP_ID!.trim(),
  };

  try {
    const app: FirebaseApp =
      getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    cachedAuth = getAuth(app);
    return cachedAuth;
  } catch (err) {
    console.warn('[DOAE Hotspot Admin] ไม่สามารถเริ่มต้น Firebase Auth:', err);
    return null;
  }
}

export function isAuthorizedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const { adminEmails } = getFirebaseEnvStatus();
  if (adminEmails.length === 0) return false;
  return adminEmails.includes(email.trim().toLowerCase());
}

export function subscribeAdminAuth(
  callback: (user: User | null, isAuthorizedAdmin: boolean) => void
): () => void {
  const auth = getFirebaseAuthInstance();
  if (!auth) {
    callback(null, false);
    return () => {};
  }
  return onAuthStateChanged(auth, (user) => {
    callback(user, isAuthorizedAdminEmail(user?.email));
  });
}

export async function loginAdminWithEmail(
  email: string,
  password: string
): Promise<User> {
  const auth = getFirebaseAuthInstance();
  if (!auth) {
    throw new Error('ยังไม่ได้ตั้งค่า Firebase Authentication ในระบบ');
  }
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function loginAdminWithGoogle(): Promise<User> {
  const auth = getFirebaseAuthInstance();
  if (!auth) {
    throw new Error('ยังไม่ได้ตั้งค่า Firebase Authentication ในระบบ');
  }
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}

export async function logoutAdmin(): Promise<void> {
  const auth = getFirebaseAuthInstance();
  if (!auth) return;
  await signOut(auth);
}
