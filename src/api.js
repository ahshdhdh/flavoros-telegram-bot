// src/api.js
// Server API bilan ishlash uchun fetch wrapper

const BASE_URL = 'https://ckht006j-3000.euw.devtunnels.ms'

async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(`API xatolik (${res.status}): ${text || res.statusText}`)
  }
  return res.json()
}

// ─── GET ───
export function apiGet(endpoint) {
  return request(endpoint)
}

// ─── POST ───
export function apiPost(endpoint, data) {
  return request(endpoint, {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

// ─── PUT ───
export function apiPut(endpoint, data) {
  return request(endpoint, {
    method: 'PUT',
    body: JSON.stringify(data),
  })
}

// ─── PATCH ───
export function apiPatch(endpoint, data) {
  return request(endpoint, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

// ─── DELETE ───
export function apiDelete(endpoint) {
  return request(endpoint, { method: 'DELETE' })
}
