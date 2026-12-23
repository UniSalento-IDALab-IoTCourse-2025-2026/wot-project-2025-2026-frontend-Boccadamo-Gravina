/**
 * Canale minimo per segnalare che la sessione Keycloak non è più valida
 * (refresh del token fallito o 401 su una chiamata autenticata).
 *
 * Chi rileva il problema (axiosInstance, AuthContext) chiama emitSessionExpired();
 * AuthContext ascolta e mostra l'avviso, senza ricaricare la pagina da solo.
 */
const listeners = new Set()

export function onSessionExpired(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function emitSessionExpired() {
  for (const listener of listeners) listener()
}
