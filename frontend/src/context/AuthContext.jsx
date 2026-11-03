import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getTokenExpiry } from '../utils/token.js';

const AuthContext = createContext(null);
const TOKEN_KEY = 'finanzas_token';
const USER_KEY = 'finanzas_user';

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}

// Al cargar la página: si el token guardado ya venció, no lo usamos y avisamos
function readStoredSession() {
  const stored = localStorage.getItem(TOKEN_KEY);
  if (!stored) return { token: null, expired: false };

  const exp = getTokenExpiry(stored);
  if (exp && exp <= Date.now()) return { token: null, expired: true };

  return { token: stored, expired: false };
}

export function AuthProvider({ children }) {
  const [initial] = useState(readStoredSession);
  const [token, setToken] = useState(initial.token);
  const [user, setUser] = useState(() => (initial.token ? readStoredUser() : null));
  const [sessionExpired, setSessionExpired] = useState(initial.expired);

  useEffect(() => {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }, [token]);

  useEffect(() => {
    if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(USER_KEY);
  }, [user]);

  const expireSession = useCallback(() => {
    setToken(null);
    setUser(null);
    setSessionExpired(true);
  }, []);

  // Cierre automático a la hora exacta de vencimiento del token
  useEffect(() => {
    if (!token) return;
    const exp = getTokenExpiry(token);
    if (!exp) return;

    const id = setTimeout(expireSession, Math.max(exp - Date.now(), 0));
    return () => clearTimeout(id);
  }, [token, expireSession]);

  // Respaldo: cualquier petición que reciba un 401 cierra la sesión
  useEffect(() => {
    window.addEventListener('auth:expired', expireSession);
    return () => window.removeEventListener('auth:expired', expireSession);
  }, [expireSession]);

  function login(newToken, newUser) {
    setToken(newToken);
    setUser(newUser ?? null);
    setSessionExpired(false);
  }

  function logout() {
    setToken(null);
    setUser(null);
    setSessionExpired(false); // cerrar sesión a mano no muestra el aviso
  }

  return (
    <AuthContext.Provider
      value={{ token, user, sessionExpired, isAuthenticated: !!token, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe usarse dentro de un AuthProvider');
  return context;
}