// src/db.js
// Server API bilan ishlash — lowdb o'rniga HTTP fetch

export { apiGet, apiPost, apiPut, apiPatch, apiDelete } from './api.js'

// Yangi order uchun unikal id
export function genId() {
  return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4)
}

// Helper — narxni number qilib
export function toNum(v) {
  const n = parseInt(v, 10)
  return Number.isFinite(n) ? n : 0
}
