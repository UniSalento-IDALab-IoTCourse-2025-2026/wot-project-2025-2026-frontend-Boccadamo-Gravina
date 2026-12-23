import { createContext, useContext, useEffect, useRef, useState } from 'react'
import getKeycloak from '../services/keycloak'
import { emitSessionExpired, onSessionExpired } from '../services/sessionEvents'

// Rinnova il token se scade entro questo margine quando la scheda torna visibile
const VISIBILITY_REFRESH_MIN_VALIDITY_S = 60

const AuthContext = createContext(null)

function parseUser(tokenParsed) {
  if (!tokenParsed) return null
  const roles = tokenParsed.realm_access?.roles ?? []
  const role = roles.includes('admin')
    ? 'ADMIN'
    : roles.includes('citizen')
    ? 'CITIZEN'
    : null
  return {
    id: tokenParsed.sub,
    username: tokenParsed.preferred_username,
    email: tokenParsed.email,
    role,
  }
}

export function AuthProvider({ children }) {
  const keycloak = getKeycloak();

  const [isAuthenticated, setIsAuthenticated] = useState(keycloak.authenticated ?? false)
  const [user, setUser] = useState(() => parseUser(keycloak.tokenParsed))
  const [token, setToken] = useState(keycloak.token ?? null)
  // true quando la sessione Keycloak è scaduta senza un logout volontario:
  // isAuthenticated e user restano invariati, così la pagina corrente (es. What-If)
  // non viene smontata dalle ProtectedRoute e il lavoro resta visibile.
  const [sessionExpired, setSessionExpired] = useState(false)
  const loggingOutRef = useRef(false)

  useEffect(() => {
    // Istanza singleton letta qui (non quella del render) perché l'effect ne imposta i callback
    const kc = getKeycloak()

    const syncToken = () => {
      setToken(kc.token)
      setUser(parseUser(kc.tokenParsed))
    }

    kc.onAuthSuccess = () => {
      setIsAuthenticated(true)
      setSessionExpired(false)
      syncToken()
    }

    kc.onAuthRefreshSuccess = syncToken

    // keycloak-js svuota il token (e chiama onAuthLogout) anche quando un refresh fallisce:
    // se non è un logout volontario lo trattiamo come sessione scaduta.
    kc.onAuthLogout = () => {
      if (loggingOutRef.current) return
      setToken(null)
      setSessionExpired(true)
    }

    kc.onAuthRefreshError = () => emitSessionExpired()

    kc.onTokenExpired = () => {
      kc.updateToken(30).catch(() => emitSessionExpired())
    }

    // Con la scheda in background il browser rallenta i timer (e con il PC in sospensione
    // si fermano): al ritorno sulla pagina rinnoviamo subito il token se serve.
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible' || !kc.authenticated) return
      kc.updateToken(VISIBILITY_REFRESH_MIN_VALIDITY_S).catch(() => emitSessionExpired())
    }
    document.addEventListener('visibilitychange', handleVisibility)

    const unsubscribe = onSessionExpired(() => {
      if (!loggingOutRef.current) setSessionExpired(true)
    })

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
      unsubscribe()
    }
  }, [])

  function login() {
    keycloak.login()
  }

  // Dopo una sessione scaduta: riaccede e torna sulla stessa pagina
  function relogin() {
    keycloak.login({ redirectUri: window.location.href })
  }

  function register() {
    keycloak.register()
  }

  function logout() {
    loggingOutRef.current = true
    localStorage.removeItem('kc_logged_in')
    keycloak.logout({ redirectUri: window.location.origin })
  }

  async function refreshUser() {
    try {
      // Forziamo il refresh impostando un valore altissimo o chiamando updateToken( -1)
      const refreshed = await keycloak.updateToken(-1); 
      if (refreshed) {
        setToken(keycloak.token);
        setUser(parseUser(keycloak.tokenParsed));
      }
    } catch (error) {
      console.error("Errore nel refresh del profilo", error);
    }
  }  
  
  return (
    <AuthContext.Provider
      value={{ isAuthenticated, user, token, sessionExpired, login, relogin, logout, register, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
