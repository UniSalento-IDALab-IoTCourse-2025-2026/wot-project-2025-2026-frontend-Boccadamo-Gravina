import axios from 'axios'
import getKeycloak from './keycloak'

const axiosInstance = axios.create({
  timeout: 10000,
})

axiosInstance.interceptors.request.use(async (config) => {
  const keycloak = getKeycloak();

  if (keycloak.authenticated) {
    try {
      await keycloak.updateToken(30)
    } catch {
      keycloak.login()
      return Promise.reject(new Error('Token refresh failed'))
    }
    config.headers.Authorization = `Bearer ${keycloak.token}`
  }
  return config
})

axiosInstance.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !error.config?.skipAuthRedirect) {
      const keycloak = getKeycloak();

      keycloak.login()
    }
    // if (error.response?.status === 403) {
    //   window.location.href = '/access-denied'
    // }
    return Promise.reject(error)
  }
)

export default axiosInstance
