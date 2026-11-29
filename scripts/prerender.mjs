// Build-time / on-demand prerender: writes real HTML for the home page and every published product,
// plus sitemap.xml, llms.txt and llms-full.txt, so search engines and AI crawlers read the content
// without running JavaScript. nginx serves files as-is (try_files $uri), so products are written as
// /منتج/<slug>.html (nginx: try_files $uri $uri.html), served at /منتج/<slug>. React then takes over
// in the browser, starting from the embedded data.
//
// Usage: API_URL=http://127.0.0.1:5090 DIST=/var/www/feasibility/web-app/dist node scripts/prerender.mjs
// Needs dist/spa.html (the plain SPA shell, copied from index.html at build time).
import fs from 'node:fs/promises'
import path from 'node:path'
import { SITE_URL, SITE_NAME, productPath, pctText, END_LABELS, END_ORDER, summaryText, metaDescription, withAl, sizedImage, absUrl } from '../src/seo.js'

const API = (process.env.API_URL || 'http://127.0.0.1:5090').replace(/\/$/, '')
const DIST = path.resolve(process.env.DIST || 'dist')
const ORG = 'زاد'

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const jsonForScript = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026')
const abs = (p) => (p.startsWith('http') ? p : SITE_URL + p)
const imageAbs = (src) => (!src ? '' : src.startsWith('/api/') ? SITE_URL + src : src)
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
const monthLabel = (d) => {
  const m = /^(\d{4})-(\d{1,2})/.exec(d || '')
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : d || ''
}
const isoDate = (d) => (d ? new Date(d).toISOString().slice(0, 10) : undefined)

async function api(p) {
  const r = await fetch(API + '/api' + p)
  if (!r.ok) throw new Error(`${p}: ${r.status}`)
  return r.json()
}

// ---------- shell ----------
function page(shell, { title, description, canonical, image, imageAlt, jsonld, body, boot, ogType = 'website', keywords }) {
  const head = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<link rel="canonical" href="${esc(canonical)}" />`,
    keywords?.length ? `<meta name="keywords" content="${esc(keywords.join('، '))}" />` : '',
    `<meta name="robots" content="index, follow, max-image-preview:large" />`,
    `<meta property="og:site_name" content="${esc(SITE_NAME)}" />`,
    `<meta property="og:locale" content="ar_EG" />`,
    `<meta property="og:type" content="${ogType}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:url" content="${esc(canonical)}" />`,
    image ? `<meta property="og:image" content="${esc(image)}" />` : '',
    image ? `<meta property="og:image:alt" content="${esc(imageAlt || title)}" />` : '',
    `<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${esc(title)}" />`,
    `<meta name="twitter:description" content="${esc(description)}" />`,
    image ? `<meta name="twitter:image" content="${esc(image)}" />` : '',
    image && image.startsWith('https://upload.wikimedia.org') ? '<link rel="preconnect" href="https://upload.wikimedia.org" />' : '',
    `<script type="application/ld+json">${jsonForScript(jsonld)}</script>`,
  ]
    .filter(Boolean)
    .join('\n    ')
  return shell
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace(/\s*<meta name="description"[^>]*>/, '')
    .replace('</head>', `    ${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>\n    <script id="__DATA__" type="application/json">${jsonForScript(boot)}</script>`)
}

const ORG_LD = { '@type': 'Organization', '@id': SITE_URL + '/#org', name: ORG, url: SITE_URL }
const SITE_LD = {
  '@type': 'WebSite',
  '@id': SITE_URL + '/#website',
  name: SITE_NAME,
  url: SITE_URL + '/',
  inLanguage: 'ar-EG',
  publisher: { '@id': SITE_URL + '/#org' },
  description: 'سعر المنتج اللي الزبون بيدفعه، بيتوزع على إيه بالظبط؟ توزيع بالنسب لكل مرحلة وبند لحد أجر العمالة والطاقة والإهلاك.',
}

// ---------- product ----------
function treeHtml(nodes, unit, parentName) {
  if (!nodes?.length) return ''
  return `<ul>${nodes
    .map((n) => {
      const name = `${esc(n.name)}${n.spec ? ` <span class="spec">${esc(n.spec)}</span>` : ''}`
      const share = `${pctText(n.percentOfTotal)} من سعر ${esc(withAl(unit))}${parentName ? ` (${pctText(n.percentOfParent)} من ${esc(parentName)})` : ''}`
      const qty = n.quantity != null ? ` · ${esc(n.quantity)} ${esc(n.quantityUnit || '')} لكل ${esc(unit)}` : ''
      const end = !n.children?.length && n.endReason ? ` · ${esc(END_LABELS[n.endReason] || '')}` : ''
      const life = n.endReason === 'rent' && n.lifeYears ? ` · الإهلاك على ${esc(n.lifeYears)} سنة` : ''
      const link = n.linkedProduct ? ` · <a href="${esc(productPath(n.linkedProduct))}">توزيع ${esc(n.linkedProduct.name)}</a>` : ''
      return `<li><b>${name}</b>: ${share}${qty}${end}${life}${link}${treeHtml(n.children, unit, n.name)}</li>`
    })
    .join('')}</ul>`
}

function collectSources(b) {
  const out = []
  const seen = new Set()
  const add = (s) => {
    if (!s) return
    const k = s.url || `${s.title}|${s.note}`
    if (seen.has(k)) return
    seen.add(k)
    out.push(s)
  }
  ;(b.product.sources || []).forEach(add)
  const walk = (ns) => ns?.forEach((n) => { add(n.source); walk(n.children) })
  walk(b.children)
  return out
}

function productPage(shell, b, ends, catName) {
  const p = b.product
  const unit = p.unit
  const url = absUrl(productPath(p))
  const t = b.endTotals || {}
  const summary = summaryText(p, t, b.children)
  const description = metaDescription(p, t)
  const title = `${p.name}: توزيع سعر ${withAl(unit)} بالنسب | ${SITE_NAME}`
  const image = imageAbs(p.image)
  const sources = collectSources(b)
  const stages = b.children || []

  const endRows = END_ORDER.filter((k) => t[k] > 0)
    .map((k) => `<tr><th scope="row">${esc(END_LABELS[k])}</th><td>${pctText(t[k])}</td></tr>`)
    .join('')
  const stageRows = stages.map((s) => `<tr><th scope="row">${esc(s.name)}</th><td>${pctText(s.percentOfTotal)}</td></tr>`).join('')
  const topItems = END_ORDER.filter((k) => ['labor', 'energy', 'rent'].includes(k) && ends?.types?.[k]?.items?.length)
    .map((k) => `<h3>${esc(END_LABELS[k])} (${pctText(ends.types[k].total)})</h3><ol>${ends.types[k].items.slice(0, 10)
      .map((it) => `<li>${esc(it.name)}${it.spec ? ` ${esc(it.spec)}` : ''}: ${pctText(it.share)}</li>`).join('')}</ol>`)
    .join('')
  const credit = p.imageCredit
    ? `<figcaption>صورة: ${esc([p.imageCredit.author, p.imageCredit.license].filter(Boolean).join(' · '))}${p.imageCredit.source ? ` · <a href="${esc(p.imageCredit.source)}" rel="noopener">المصدر</a>` : ''}</figcaption>`
    : ''
  const faq = [
    [`سعر ${unit} «${p.name}» بيتوزع على إيه؟`, summary],
    t.labor > 0 ? [`قد إيه من سعر ${unit} «${p.name}» أجور عمالة؟`, `${pctText(t.labor)} من السعر أجور عمالة، شامل الربح كعائد لصاحب كل مرحلة.`] : null,
    t.energy > 0 ? [`قد إيه من سعر ${unit} «${p.name}» طاقة؟`, `${pctText(t.energy)} من السعر طاقة: كهرباء وسولار وغاز ووقود في كل مراحل السلسلة.`] : null,
  ].filter(Boolean)

  const body = `<div class="page prerendered">
<nav class="crumbs" aria-label="مسار الصفحة"><a href="/">المنتجات</a> / <span>${esc(catName || '')}</span></nav>
<article>
<header class="product-head">
<h1>${esc(p.name)}<span class="h1-sub">: توزيع سعر ${esc(withAl(unit))}</span></h1>
${p.description ? `<p class="desc">${esc(p.description)}</p>` : ''}
<p class="summary">${esc(summary)}</p>
${p.breakdownDate ? `<p class="updated">تحديث ${esc(monthLabel(p.breakdownDate))}</p>` : ''}
${image ? `<figure><img src="${esc(sizedImage(image, 500))}" alt="${esc(p.name)}" width="500" height="375" fetchpriority="high" decoding="async" />${credit}</figure>` : ''}
</header>
<section><h2>توزيع السعر حسب نهاية الفرع</h2>
<p>كل فرع بينتهي عند أجر عمالة (والربح معاها كعائد لصاحب العمل)، أو طاقة، أو إهلاك (استخدام معدة أو مكان)، أو بند مشتّت أقل من 1%. نسبة السعر اللي وصلت لنهاية: ${pctText(b.completeness)}.</p>
<table><caption>نصيب كل نوع من سعر ${esc(withAl(unit))}</caption><thead><tr><th scope="col">النوع</th><th scope="col">النسبة من السعر</th></tr></thead><tbody>${endRows}</tbody></table>
${topItems}
</section>
<section><h2>مراحل سلسلة القيمة</h2>
<table><caption>نصيب كل مرحلة من سعر ${esc(withAl(unit))}</caption><thead><tr><th scope="col">المرحلة</th><th scope="col">النسبة من السعر</th></tr></thead><tbody>${stageRows}</tbody></table>
</section>
<section><h2>البنود بالتفصيل</h2>${treeHtml(stages, unit)}</section>
${p.keywords?.length ? `<section><h2>عمليات بحث مرتبطة</h2><p>${p.keywords.map(esc).join('، ')}</p></section>` : ''}
<section><h2>أسئلة شائعة</h2>${faq.map(([q, a]) => `<h3>${esc(q)}</h3><p>${esc(a)}</p>`).join('')}</section>
<section><h2>المصادر</h2><ol>${sources
    .map((s) => `<li>${esc([s.title, s.note, s.date].filter(Boolean).join(' · '))}${s.url ? ` — <a href="${esc(s.url)}" rel="noopener">${esc(s.url)}</a>` : ''}</li>`)
    .join('')}</ol></section>
${b.suggestions?.length ? `<section><h2>اقتراحات تشوفها</h2><ul>${b.suggestions
    .map((s) => `<li>${s.linkedProduct ? `<a href="${esc(productPath(s.linkedProduct))}">${esc(s.title)}</a>` : esc(s.title)}${s.note ? `: ${esc(s.note)}` : ''}</li>`)
    .join('')}</ul></section>` : ''}
</article>
</div>`

  const modified = isoDate(p.updatedAt) || undefined
  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG_LD,
      SITE_LD,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'المنتجات', item: SITE_URL + '/' },
          { '@type': 'ListItem', position: 2, name: p.name, item: url },
        ],
      },
      {
        '@type': 'Dataset',
        '@id': url + '#dataset',
        name: `توزيع سعر ${unit} ${p.name}`,
        description: summary,
        url,
        inLanguage: 'ar-EG',
        isAccessibleForFree: true,
        creator: { '@id': SITE_URL + '/#org' },
        publisher: { '@id': SITE_URL + '/#org' },
        dateModified: modified,
        temporalCoverage: p.breakdownDate || undefined,
        spatialCoverage: { '@type': 'Place', name: 'مصر' },
        keywords: [...new Set([p.name, ...(p.keywords || []), 'توزيع السعر', 'هيكل التكلفة', 'سلسلة القيمة', catName].filter(Boolean))],
        image: image || undefined,
        variableMeasured: [
          ...END_ORDER.filter((k) => t[k] > 0).map((k) => ({ '@type': 'PropertyValue', name: END_LABELS[k], value: t[k], unitText: 'PERCENT' })),
          ...stages.map((s) => ({ '@type': 'PropertyValue', name: `مرحلة: ${s.name}`, value: s.percentOfTotal, unitText: 'PERCENT' })),
        ],
        citation: sources.filter((s) => s.url).map((s) => s.url),
        distribution: {
          '@type': 'DataDownload',
          encodingFormat: 'application/json',
          contentUrl: `${SITE_URL}/api/products/${p.id}/breakdown`,
        },
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
      },
    ],
  }

  return page(shell, {
    title,
    description,
    canonical: url,
    image,
    imageAlt: p.name,
    jsonld,
    body,
    ogType: 'article',
    keywords: p.keywords,
    // The page only shows the top places in a tooltip: keep 3 per item so the embedded data stays light.
    boot: { page: 'product', id: p.id, slug: p.slug, breakdown: b, ends: ends && { ...ends, types: Object.fromEntries(Object.entries(ends.types).map(([k, t]) => [k, { ...t, items: t.items.map((it) => ({ ...it, places: it.places.slice(0, 3) })) }])) } },
  })
}

// ---------- home ----------
function homePage(shell, cats, products) {
  const byCat = cats
    .map((c) => ({ c, list: products.filter((p) => String(p.category?._id) === String(c._id)) }))
    .filter((g) => g.list.length)
  const description = `توزيع سعر ${products.length} منتج مصري بالنسب: الحليب والأعلاف والأسمدة والتعبئة وغيرها. كل منتج = 100% متقسم على مراحله لحد أجر العمالة والطاقة والإهلاك، من غير أسعار، ومعاه المصادر.`
  const body = `<div class="page prerendered">
<header class="masthead"><h1>${esc(SITE_NAME)}</h1>
<p>السعر اللي الزبون بيدفعه، بيتوزّع على إيه بالظبط؟ كل منتج هنا = 100%، متقسم على مراحل سلسلة القيمة، وكل مرحلة على بنودها الدقيقة بمواصفتها وكميتها. نسب بس، من غير أسعار، لأن الأسعار بتتغير والنسب بتفضل.</p></header>
<h2>كل المنتجات</h2>
${byCat.map(({ c, list }) => `<section><h3>${esc(c.name)}</h3><ul>${list
    .map((p) => `<li><a href="${esc(productPath(p))}">${esc(p.name)}</a> (لكل ${esc(p.unit)})</li>`)
    .join('')}</ul></section>`).join('\n')}
</div>`
  const jsonld = {
    '@context': 'https://schema.org',
    '@graph': [
      ORG_LD,
      SITE_LD,
      {
        '@type': 'ItemList',
        name: 'كل المنتجات',
        itemListElement: products.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: absUrl(productPath(p)) })),
      },
    ],
  }
  return page(shell, {
    title: `${SITE_NAME}: سعر كل منتج بيتوزع على إيه بالنسب`,
    description,
    canonical: SITE_URL + '/',
    jsonld,
    body,
    boot: { page: 'home', categories: cats, products },
  })
}

// ---------- text files ----------
function llmsTxt(products, details) {
  const lines = [
    `# ${SITE_NAME}`,
    '',
    '> موقع مصري بيجاوب على سؤال واحد: سعر المنتج اللي الزبون بيدفعه، بيتوزّع على إيه بالظبط، وبأنهي نسبة؟ كل منتج = 100% من سعره، متقسم على مراحل سلسلة القيمة لحد بنود دقيقة، وكل فرع بينتهي عند أجر عمالة (والربح معاها كعائد لصاحب العمل) أو طاقة أو إهلاك (استخدام معدة أو مكان) أو بند مشتّت أقل من 1%. نسب بس، من غير أسعار بالجنيه.',
    '',
    `- النص الكامل لكل المنتجات: ${SITE_URL}/llms-full.txt`,
    `- البيانات JSON لأي منتج: ${SITE_URL}/api/products/<id>/breakdown`,
    '',
    '## المنتجات',
    '',
    ...products.map((p) => {
      const d = details.get(String(p._id))
      return `- [${p.name}](${absUrl(productPath(p))}): ${d ? summaryText(d.b.product, d.b.endTotals, d.b.children) : ''}`
    }),
    '',
  ]
  return lines.join('\n')
}

function treeText(nodes, unit, depth = 0, parentName) {
  return (nodes || [])
    .map((n) => {
      const pad = '  '.repeat(depth)
      const end = !n.children?.length && n.endReason ? ` [${END_LABELS[n.endReason]}]` : ''
      const link = n.linkedProduct ? ` → توزيع «${n.linkedProduct.name}»` : ''
      return `${pad}- ${n.name}${n.spec ? ` ${n.spec}` : ''}: ${pctText(n.percentOfTotal)} من سعر ${withAl(unit)}${parentName ? ` (${pctText(n.percentOfParent)} من ${parentName})` : ''}${end}${link}\n${treeText(n.children, unit, depth + 1, n.name)}`
    })
    .join('')
}

function llmsFull(products, details) {
  const parts = [`# ${SITE_NAME}: النص الكامل\n\nكل النسب من سعر الوحدة اللي الزبون بيدفعه في مصر. «من سعر الـ...» = نصيب البند من السعر كله، وبين القوسين نصيبه من البند اللي فوقه.\n`]
  for (const p of products) {
    const d = details.get(String(p._id))
    if (!d) continue
    const { b } = d
    const t = b.endTotals || {}
    const src = collectSources(b)
    parts.push(
      [
        `## ${b.product.name} (لكل ${b.product.unit})`,
        `الرابط: ${absUrl(productPath(p))}`,
        b.product.breakdownDate ? `التحديث: ${monthLabel(b.product.breakdownDate)}` : '',
        '',
        summaryText(b.product, t, b.children),
        '',
        '### حسب نهاية الفرع',
        ...END_ORDER.filter((k) => t[k] > 0).map((k) => `- ${END_LABELS[k]}: ${pctText(t[k])}`),
        '',
        '### البنود',
        treeText(b.children, b.product.unit).trimEnd(),
        '',
        '### المصادر',
        ...src.map((s) => `- ${[s.title, s.note, s.date].filter(Boolean).join(' · ')}${s.url ? ` — ${s.url}` : ''}`),
        '',
      ]
        .filter((l) => l !== null)
        .join('\n')
    )
  }
  return parts.join('\n')
}

function sitemap(products) {
  const urls = [
    { loc: SITE_URL + '/', lastmod: isoDate(Math.max(...products.map((p) => +new Date(p.updatedAt || 0)))) },
    ...products.map((p) => ({ loc: absUrl(productPath(p)), lastmod: isoDate(p.updatedAt) })),
  ]
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`
}

// ---------- main ----------
async function writeFileAtomic(file, content) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  const tmp = `${file}.tmp-${process.pid}`
  await fs.writeFile(tmp, content)
  await fs.rename(tmp, file)
}

async function main() {
  const shell = await fs.readFile(path.join(DIST, 'spa.html'), 'utf8')
  const [cats, products] = await Promise.all([api('/categories'), api('/products?status=published')])
  const catName = new Map(cats.map((c) => [String(c._id), c.name]))
  const details = new Map()
  for (const p of products) {
    const [b, ends] = await Promise.all([api(`/products/${p._id}/breakdown`), api(`/products/${p._id}/ends`).catch(() => null)])
    details.set(String(p._id), { b, ends })
    if (!p.slug) {
      console.error(`skip ${p.name}: no slug yet`)
      continue
    }
    await writeFileAtomic(path.join(DIST, 'منتج', `${p.slug}.html`), productPage(shell, b, ends, catName.get(String(p.category?._id))))
  }
  // Remove pages of products that are no longer published.
  const keep = new Set(products.filter((p) => p.slug).map((p) => `${p.slug}.html`))
  for (const f of await fs.readdir(path.join(DIST, 'منتج')).catch(() => []))
    if (f.endsWith('.html') && !keep.has(f)) await fs.rm(path.join(DIST, 'منتج', f))
  // Old /products/<id>.html pages: the server now answers those URLs with a 301 to /منتج/<slug>.
  await fs.rm(path.join(DIST, 'products'), { recursive: true, force: true })
  await writeFileAtomic(path.join(DIST, 'index.html'), homePage(shell, cats, products))
  await writeFileAtomic(path.join(DIST, 'sitemap.xml'), sitemap(products))
  await writeFileAtomic(path.join(DIST, 'llms.txt'), llmsTxt(products, details))
  await writeFileAtomic(path.join(DIST, 'llms-full.txt'), llmsFull(products, details))
  console.log(`prerendered ${products.length} products + home, sitemap.xml, llms.txt, llms-full.txt`)
}

main().catch((e) => {
  console.error('prerender failed:', e.message)
  process.exit(1)
})
