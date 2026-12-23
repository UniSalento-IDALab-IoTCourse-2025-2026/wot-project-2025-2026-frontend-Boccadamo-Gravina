import axios from 'axios'
import getKeycloak from './keycloak'
import { emitSessionExpired } from './sessionEvents'

const axiosInstance = axios.create({
  timeout: 10000,
})

axiosInstance.interceptors.request.use(async (config) => {
  const keycloak = getKeycloak();

  if (keycloak.authenticated) {
    try {
      await keycloak.updateToken(30)
    } catch {
      // Niente redirect immediato: si perderebbe il lavoro nella pagina.
      // L'avviso "sessione scaduta" lascia scegliere all'utente quando riaccedere.
      emitSessionExpired()
      return Promise.reject(new Error('Sessione scaduta: accedi di nuovo'))
    }
    config.headers.Authorization = `Bearer ${keycloak.token}`
  }
  return config
})

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.skipAuthRedirect) {
      emitSessionExpired()
    }
    // if (error.response?.status === 403) {
    //   window.location.href = '/access-denied'
    // }
    return Promise.reject(error)
  }
)

export default axiosInstance
