import { createContext, useContext, useEffect, useState } from 'react'
import getKeycloak from '../services/keycloak'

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

  useEffect(() => {
    keycloak.onAuthSuccess = () => {
      setIsAuthenticated(true)
      setUser(parseUser(keycloak.tokenParsed))
      setToken(keycloak.token)
    }

    keycloak.onAuthLogout = () => {
      setIsAuthenticated(false)
      setUser(null)
      setToken(null)
    }

    keycloak.onTokenExpired = () => {
      keycloak.updateToken(30).then((refreshed) => {
        if (refreshed) {
          setToken(keycloak.token)
          setUser(parseUser(keycloak.tokenParsed))
        }
      })
    }
  }, [])

  function login() {
    keycloak.login()
  }
  
  function register() {
    keycloak.register()
  }

  function logout() {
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
    <AuthContext.Provider value={{ isAuthenticated, user, token, login, logout, register, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
