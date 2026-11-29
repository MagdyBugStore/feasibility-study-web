// Shared by the React app and the build-time prerender (scripts/prerender.mjs): the plain-language
// summary of a product, so people, search engines and AI assistants all read the same sentences.

export const SITE_URL = 'https://feasibility.zad-shipping.com'
export const SITE_NAME = 'توزيع سعر المنتج'

// «لتر» -> «اللتر», for running text.
export const withAl = (unit) => (String(unit || '').startsWith('ال') ? unit : `ال${unit}`)

// Product page path: /منتج/<arabic-slug>. Takes a product (or a { id, slug } link); without a slug it falls
// back to the old /products/<id>, which the server redirects (301) to the slug URL.
export const productPath = (p) =>
  p && typeof p === 'object'
    ? p.slug ? `/منتج/${p.slug}` : `/products/${p.id || p._id}`
    : `/products/${p}`
// Absolute, percent-encoded URL (for canonical, sitemap, JSON-LD).
export const absUrl = (path) => SITE_URL + encodeURI(path)

const trim = (s) => (s.includes('.') ? s.replace(/\.?0+$/, '') : s)
export const pctText = (n) => trim(Number(n || 0).toFixed(n >= 10 ? 1 : 2)) + '%'

export const END_LABELS = {
  labor: 'أجور عمالة',
  energy: 'طاقة',
  rent: 'إهلاك معدات وأماكن',
  scattered: 'بنود مشتّتة (أقل من 1%)',
  linked: 'منتجات مربوطة',
  pending: 'لسه محتاج تفصيل',
}
export const END_ORDER = ['labor', 'energy', 'rent', 'scattered', 'linked', 'pending']

// Two sentences with the numbers: what the price ends in, and its biggest stages.
export function summaryText(product, endTotals, stages) {
  const t = endTotals || {}
  const ends = ['labor', 'energy', 'rent']
    .filter((k) => t[k] > 0)
    .map((k, i) => `${i ? 'و' : ''}${pctText(t[k])} ${END_LABELS[k]}`)
  let first = `${ends.join('، ')} من سعر ${product.unit} «${product.name}»`
  if (t.labor > 0) first += '، والربح محسوب ضمن أجور العمالة كعائد لصاحب العمل'
  if (t.pending > 0.05) first += `، والباقي ${pctText(t.pending)} لسه محتاج تفصيل`
  first += '.'
  const top = [...(stages || [])].sort((a, b) => b.percentOfTotal - a.percentOfTotal).slice(0, 3)
  const second = top.length
    ? `أكبر مراحل السعر: ${top.map((s, i) => `${i ? 'و' : ''}${s.name} ${pctText(s.percentOfTotal)}`).join('، ')}.`
    : ''
  return `${first} ${second}`.trim()
}

// Short one-line description for <meta name="description"> (≈ 155 chars).
export function metaDescription(product, endTotals) {
  const t = endTotals || {}
  const parts = ['labor', 'energy', 'rent'].filter((k) => t[k] > 0).map((k) => `${END_LABELS[k]} ${pctText(t[k])}`)
  return `سعر ${product.unit} «${product.name}» بيتوزع على إيه؟ ${parts.join('، ')}. توزيع بالنسب لكل مرحلة وبند، من غير أسعار، ومعاه المصادر.`
}

// Wikimedia thumbnails come in standard widths (120, 250, 330, 500, 960…): ask for the one the layout needs.
// Self-hosted photos (/img/<id>-500.webp) also have a 120px square: /img/<id>-120.webp.
export const sizedImage = (src, w) => {
  if (!src) return src
  if (/\/img\/[0-9a-f]{24}-500\.webp$/.test(src)) return w <= 120 ? src.replace(/-500\.webp$/, '-120.webp') : src
  return src.includes('upload.wikimedia.org') && /\/\d+px-[^/?]+$/.test(src) ? src.replace(/\/\d+px-([^/?]+)$/, `/${w}px-$1`) : src
}
