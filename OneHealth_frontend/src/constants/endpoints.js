const getEnv = (key) => window._env_?.[key] || import.meta.env[key];

const ACCOUNT_BASE = getEnv('VITE_ACCOUNT_URL')

export const ENDPOINTS = {
  // ── account service ──────────────────────────────────────────
  account: {
    role: (id) => `${ACCOUNT_BASE}/account/role/${id}`,

    citizen: {
      self: `${ACCOUNT_BASE}/professional/self`,
    },
    admin: {
      self: `${ACCOUNT_BASE}/company/self`,
    }
  }
}
