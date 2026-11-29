const BASE = import.meta.env.VITE_API_URL || ''

export async function api(path) {
  const res = await fetch(`${BASE}/api${path}`)
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'تعذر تحميل البيانات')
  return res.json()
}

const trim = (s) => (s.includes('.') ? s.replace(/\.?0+$/, '') : s)
export const pct = (n) => trim(Number(n).toFixed(n >= 10 ? 1 : 2)) + '%'
export const num = (n) => trim(Number(n).toFixed(4))

// Stage colors, in order.
export const STAGE_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)']

export const fullName = (n) => (n.spec ? `${n.name} ${n.spec}` : n.name)

// Absolute URL for a product image (uploaded ones are served by the API under /api/uploads).
export const imageUrl = (src) => (src && src.startsWith('/api/') ? `${BASE}${src}` : src)

// Data the prerendered page embedded (<script id="__DATA__">), so the first render needs no request.
let boot
export function bootData() {
  if (boot !== undefined) return boot
  try {
    const el = typeof document !== 'undefined' && document.getElementById('__DATA__')
    boot = el ? JSON.parse(el.textContent) : null
  } catch {
    boot = null
  }
  return boot
}

export { productPath, sizedImage } from './seo.js'
