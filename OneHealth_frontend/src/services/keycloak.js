import Keycloak from 'keycloak-js';

const getEnv = (key) => window._env_?.[key] || import.meta.env[key];

let keycloakInstance = null;

export const getKeycloak = () => {
  if (keycloakInstance) {
    return keycloakInstance;
  }

  const url = getEnv('VITE_KEYCLOAK_URL');
  const realm = getEnv('VITE_KEYCLOAK_REALM');
  const clientId = getEnv('VITE_KEYCLOAK_CLIENT');

  // Controllo di sicurezza: se mancano le variabili, blocca l'app con un errore chiaro
  if (!url || !realm || !clientId) {
    throw new Error(
      `Configurazione Keycloak mancante! Verificare le variabili d'ambiente. ` +
      `Ricevuto: URL=${url}, Realm=${realm}, Client=${clientId}`
    );
  }

  const config = { url, realm, clientId };

  console.log("Inizializzazione Keycloak eseguita ORA con config:", config);

  keycloakInstance = new Keycloak(config);
  return keycloakInstance;
};

export default getKeycloak;