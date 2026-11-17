// Where the API lives:
// - http://<host>:8548  (direct LAN access)      -> backend on port 8547
// - anything else (e.g. the HTTPS proxy / PWA)   -> same origin under /api
export const API_BASE =
  window.location.port === '8548' ? window.location.origin.replace(':8548', ':8547') : `${window.location.origin}/api`
