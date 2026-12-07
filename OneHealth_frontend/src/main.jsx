import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'

// import App from './App'
import getKeycloak from './services/keycloak'
import { AuthProvider } from './context/AuthContext'
import { NotificationProvider } from './context/NotificationContext'

let App

function mountApp() {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <NotificationProvider>
            <App />
          </NotificationProvider>
        </AuthProvider>
      </BrowserRouter>
    </React.StrictMode>
  )
}

async function startApplication() {
  try {
    // Scarica il file generato da Docker (o quello locale in public/config.json)
    const response = await fetch('/config.json')
    const config = await response.json()
    
    // Salva i dati nell'oggetto globale window per renderli accessibili ovunque
    window._env_ = config
    console.log("Configurazione caricata correttamente in window._env_");

  } catch (error) {
    console.error('Impossibile caricare config.json, uso il fallback di Vite:', error)
    // Fallback per lo sviluppo locale classico se non usiamo il config.json
    window._env_ = import.meta.env;

  }

  const isAuthenticated = localStorage.getItem('kc_logged_in') === 'true';
  
  // // 2. Solo DOPO che window._env_ è popolato, inizializziamo Keycloak
  const appModule = await import('./App')
  App = appModule.default
  
  const keycloak = getKeycloak();

  if (isAuthenticated) {
    await keycloak
      .init({
        onLoad: 'check-sso',
        silentCheckSsoRedirectUri: window.location.origin + '/silent-check-sso.html',
        pkceMethod: 'S256',
        checkLoginIframe: false,
      })
      .then(() => mountApp())
      .catch((err) => {
        console.error('Keycloak init failed', err)
        mountApp()
      })
  } else {
    await keycloak
      .init({
        pkceMethod: 'S256',
        checkLoginIframe: false,
      })
      .then(() => {
        if (keycloak.authenticated) {
          localStorage.setItem('kc_logged_in', 'true')
        }
        mountApp()
      })
      .catch((err) => {
        console.error('Keycloak init failed', err)
        mountApp()
      })
    }

  }

// Avvia la catena di esecuzione
startApplication()