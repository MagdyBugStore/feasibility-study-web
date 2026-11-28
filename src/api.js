const BASE = import.meta.env.VITE_API_URL || ''

export async function api(path) {
  const res = await fetch(`${BASE}/api${path}`)
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'تعذر تحميل البيانات')
  return res.json()
}

export const TYPES = {
  labor: { label: 'عمالة', color: 'var(--labor)' },
  energy: { label: 'طاقة', color: 'var(--energy)' },
  scattered: { label: 'مشتت', color: 'var(--scattered)' },
  unresolved: { label: 'غير مُفصّل', color: 'var(--unresolved)' },
}

export const fmt = (n) => (n >= 10 ? n.toFixed(1) : n >= 1 ? n.toFixed(2) : n.toFixed(2)).replace(/\.?0+$/, '') + '%'
