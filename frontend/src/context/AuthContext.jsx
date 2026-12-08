import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onIdTokenChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { auth } from '../firebase.js';
import { apiFetch } from '../api/client.js';

const AuthContext = createContext(null);
const SESSION_MS = 60 * 60 * 1000; // 1 hora

export function AuthProvider({ children }) {
  const [authReady, setAuthReady] = useState(false); // Firebase ya respondió al cargar
  const [uid, setUid] = useState(null);              // se usa como `token` estable
  const [emailVerified, setEmailVerified] = useState(false);
  const [user, setUser] = useState(null);            // perfil de PostgreSQL
  const [profileUid, setProfileUid] = useState(null); // uid cuyo perfil ya se consultó
  const [profileRequired, setProfileRequired] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);

  // Escucha login, logout y renovaciones del token (Firebase las hace solo, cada hora)
  useEffect(() => {
    return onIdTokenChanged(auth, (fu) => {
      setUid(fu?.uid ?? null);
      setEmailVerified(fu?.emailVerified === true);
      setAuthReady(true);
      if (!fu) {
        setUser(null);
        setProfileUid(null);
        setProfileRequired(false);
      }
    });
  }, []);

  // Consulta el perfil. Si la API responde PROFILE_REQUIRED, la cuenta existe en Firebase
  // pero todavía no tiene perfil en PostgreSQL.
  const loadProfile = useCallback(async () => {
    try {
      const data = await apiFetch('/auth/me');
      setUser(data.user);
      setProfileRequired(false);
    } catch (err) {
      setUser(null);
      setProfileRequired(err?.code === 'PROFILE_REQUIRED');
    }
  }, []);

  // Carga el perfil solo cuando el correo ya está verificado
  useEffect(() => {
    if (!uid || !emailVerified) return;
    let cancelled = false;
    loadProfile().finally(() => {
      if (!cancelled) setProfileUid(uid);
    });
    return () => { cancelled = true; };
  }, [uid, emailVerified, loadProfile]);

  // Respaldo: apiFetch avisa cuando la sesión ya no sirve
  const expireSession = useCallback(() => {
    setSessionExpired(true);
    signOut(auth).catch(() => {});
  }, []);

  useEffect(() => {
    window.addEventListener('auth:expired', expireSession);
    return () => window.removeEventListener('auth:expired', expireSession);
  }, [expireSession]);

  // Cierra la sesión 1 hora después del login real (auth_time), no de la última renovación del token
  useEffect(() => {
    if (!uid) return;
    let timer;
    let cancelled = false;

    async function scheduleExpiry() {
      try {
        const current = auth.currentUser;
        if (!current) return;
        const { authTime } = await current.getIdTokenResult();
        if (cancelled) return;

        const remaining = new Date(authTime).getTime() + SESSION_MS - Date.now();
        clearTimeout(timer);
        if (remaining <= 0) {
          expireSession();
        } else {
          timer = setTimeout(expireSession, remaining);
        }
      } catch {
        // Un fallo de red no debe cerrar la sesión; el backend lo resuelve con SESSION_EXPIRED.
      }
    }

    scheduleExpiry();

    // Si la laptop estuvo suspendida, el timer pudo pausarse; revisamos al volver a la pestaña
    function onVisible() {
      if (document.visibilityState === 'visible') scheduleExpiry();
    }
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [uid, expireSession]);

  async function login(email, password) {
    setSessionExpired(false);
    await signInWithEmailAndPassword(auth, email, password);
  }

  async function logout() {
    setSessionExpired(false); // cerrar sesión a mano no muestra el aviso
    await signOut(auth);
  }

  // Para VerifyEmail: recarga el usuario y, si ya está verificado, pide un token nuevo
  const refreshSession = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    if (current.emailVerified) await current.getIdToken(true); // token con email_verified: true
    setEmailVerified(current.emailVerified === true);
    return current.emailVerified === true;
  }, []);

  const profileLoading = !!uid && emailVerified && profileUid !== uid;

  const value = {
    token: uid,                 // estable: las páginas lo usan en sus useEffect
    user,
    loading: !authReady || profileLoading,
    sessionExpired,
    isAuthenticated: !!uid,
    emailVerified,
    profileRequired,
    login,
    logout,
    refreshSession,
    refreshProfile: loadProfile, // para CompleteProfile, tras guardar el perfil
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de un AuthProvider');
  return context;
}