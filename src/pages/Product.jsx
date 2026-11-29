import { createContext, useContext, useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api, pct, num, STAGE_COLORS } from '../api'
import { REASONS, REASON_ORDER, ReasonBadge } from '../reasons.jsx'

// { open: bool, n: counter } — bumping n tells every node to open/close.
const Expand = createContext({ open: false, n: 0 })
// Global «إظهار التفاصيل» toggle (remembered in localStorage).
const Details = createContext(false)
const DETAILS_KEY = 'fs-show-details'
const readDetails = () => { try { return localStorage.getItem(DETAILS_KEY) === '1' } catch { return false } }
const writeDetails = (v) => { try { localStorage.setItem(DETAILS_KEY, v ? '1' : '0') } catch { /* ignore */ } }

// End type picked on the top bar (or null): other leaves are dimmed.
const Focus = createContext(null)
const hasReason = (n, r) => (n.children?.length ? n.children.some((c) => hasReason(c, r)) : n.endReason === r)
// Product-level sources, shown for nodes that have none of their own.
const ProductSources = createContext([])

// Second, muted line under every node: «0.45 كجم لكل لتر · 14.85% من سعر اللتر · 45% من الأعلاف»
function detailLine(n, unit, parentName) {
  const parts = []
  if (n.quantity != null) parts.push(`${num(n.quantity)} ${n.quantityUnit || ''} لكل ${unit}`.replace(/\s+/g, ' '))
  parts.push(`${pct(n.percentOfTotal)} من سعر الـ${unit}`)
  if (parentName) parts.push(`${pct(n.percentOfParent)} من ${parentName}`)
  return parts.join(' · ')
}

function GapNote({ node }) {
  if (node.balanced !== false) return null
  return <span className="gap">{node.gap < 0 ? `باقي ${pct(-node.gap)}` : `زيادة ${pct(node.gap)}`}</span>
}

function Node({ node, depth, unit, parentName, color, stage }) {
  const expand = useContext(Expand)
  const productSources = useContext(ProductSources)
  const focus = useContext(Focus)
  const allDetails = useContext(Details)
  const [open, setOpen] = useState(depth < 1)
  const [mine, setMine] = useState(false)
  useEffect(() => { if (expand.n) setOpen(expand.open) }, [expand])
  const kids = node.children || []
  const isItem = !kids.length
  const source = node.source || (isItem ? productSources[0] : null)
  const linked = node.linkedProduct
  const showDetails = allDetails || mine
  const toggleOpen = () => kids.length && setOpen(!open)

  return (
    <li className={`node ${isItem ? 'item' : 'group'} depth-${Math.min(depth, 2)} ${focus && !hasReason(node, focus) ? 'dim' : ''}`} style={{ '--c': color }}>
      <div className="node-row">
        {kids.length ? (
          <button className="toggle" onClick={toggleOpen} aria-expanded={open} aria-label={open ? 'اقفل' : 'افتح'}>
            {open ? '−' : '+'}
          </button>
        ) : (
          <span className="leaf-dot" aria-hidden />
        )}
        <span className="node-name">
          <span className="name-line">
            <b
              className={`n-title ${kids.length ? 'clickable' : ''}`}
              onClick={toggleOpen}
              role={kids.length ? 'button' : undefined}
              tabIndex={kids.length ? 0 : undefined}
              onKeyDown={(e) => { if (kids.length && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleOpen() } }}
            >
              {node.name}{isItem && node.spec && <span className="spec"> {node.spec}</span>}
            </b>
            {isItem && (node.endReason === 'linked' && linked ? (
              <Link to={`/products/${linked.id}`} className="reason-link"><ReasonBadge reason="linked" title={`افتح توزيع ${linked.name}${linked.completeness != null ? ` (مكتمل ${pct(linked.completeness)})` : ''}`} /></Link>
            ) : (
              <ReasonBadge reason={node.endReason} />
            ))}
            {!isItem && <GapNote node={node} />}
            <button
              className={`info ${mine ? 'on' : ''} no-print`}
              onClick={() => setMine(!mine)}
              aria-expanded={showDetails}
              aria-label={mine ? 'إخفاء تفاصيل البند' : 'إظهار تفاصيل البند'}
              title={mine ? 'إخفاء التفاصيل' : 'التفاصيل'}
            >ⓘ</button>
          </span>
          {showDetails && (
            <span className="details">
              {/* Stages and groups: their spec is a description, shown only on ⓘ. Leaves keep it inline. */}
              {!isItem && node.spec && <span className="detail-line">{node.spec}</span>}
              {depth > 0 && <span className="detail-line">{detailLine(node, unit, parentName)}</span>}
              {isItem && node.endReason === 'rent' && (
                <span className="detail-line">
                  {node.lifeYears
                    ? `الإهلاك على ${num(node.lifeYears)} ${node.lifeYears <= 10 ? 'سنين' : 'سنة'}: تمن الأصل ÷ ${num(node.lifeYears)} ÷ الإنتاج في السنة`
                    : 'محسوب بقيمة الإيجار (ما بيتهلكش على سنين)'}
                </span>
              )}
              {linked && node.endReason !== 'linked' && (
                <Link className="detail-line" to={`/products/${linked.id}`}>توزيع {linked.name} ←</Link>
              )}
              {(source || node.estimate) && (
                <span className="detail-line src-line">
                  المصدر: {source?.title && <b>{source.title}</b>} {source?.date} {source?.note}{' '}
                  {source?.url && <a href={source.url} target="_blank" rel="noreferrer noopener">{source.url}</a>}
                  {!source && 'مفيش مصدر منشور'}
                  {node.estimate && <span className="est-note"> · تقديري</span>}
                </span>
              )}
            </span>
          )}
        </span>
        <span className="node-stage" title={stage ? `النسبة من مرحلة «${stage.name}»` : undefined}>
          {stage && stage.percentOfTotal > 0 ? pct((node.percentOfTotal / stage.percentOfTotal) * 100) : ''}
        </span>
        <span className="node-main" title={`النسبة من سعر الـ${unit}`}>
          <span className="bar"><i style={{ width: `${Math.min(node.percentOfTotal, 100)}%` }} /></span>
          <b>{pct(node.percentOfTotal)}</b>
        </span>
      </div>
      {kids.length > 0 && open && (
        <ul>
          {kids.map((c) => (
            <Node key={c.id || c.name} node={c} depth={depth + 1} unit={unit} parentName={node.name} color={color} stage={stage || node} />
          ))}
        </ul>
      )}
    </li>
  )
}

function ReasonLegend({ nodes }) {
  const used = new Set(flatten(nodes).filter((n) => !n.children?.length).map((n) => n.endReason || 'pending'))
  const list = REASON_ORDER.filter((r) => REASONS[r].end || used.has(r))
  if (!list.length) return null
  return (
    <div className="reason-legend">
      <p className="muted">
        الفرع بينتهي بس عند واحد من 4: أجر عمالة (ومعاه الربح كعائد صاحب العمل)، طاقة، إهلاك (استخدام أي معدة أو مكان)، أو بند مشتّت (أقل من 1% من اللي فوقه).
        أي بند تاني لسه مش نهاية:
      </p>
      <ul>
        {list.map((r) => (
          <li key={r}><ReasonBadge reason={r} /> <span className="muted">{REASONS[r].hint}</span></li>
        ))}
      </ul>
    </div>
  )
}

const BAR_ORDER = ['labor', 'energy', 'rent', 'scattered', 'linked', 'pending']
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']
const monthLabel = (d) => {
  const m = /^(\d{4})-(\d{1,2})/.exec(d || '')
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : d
}

// Top bar: the whole price split by how each branch ends. Click a segment to highlight those leaves.
function EndBar({ totals, completeness, focus, setFocus }) {
  const segs = BAR_ORDER.map((r) => ({ r, v: totals?.[r] || 0 })).filter((x) => x.v > 0)
  const toggle = (r) => setFocus(focus === r ? null : r)
  return (
    <section className="endbar" aria-label="توزيع السعر حسب نهاية الفرع">
      <div className="endbar-head">
        <b>{pct(completeness)} مكتمل التفصيل</b>
        <span className="muted">وصل لنهاية: عمالة (شامل الربح) أو طاقة أو إهلاك أو مشتّت</span>
      </div>
      <div className="endbar-bar">
        {segs.map(({ r, v }) => (
          <button
            key={r}
            className={`eseg r-${r} ${focus && focus !== r ? 'dim' : ''}`}
            style={{ flexGrow: v }}
            onClick={() => toggle(r)}
            aria-pressed={focus === r}
            title={`${REASONS[r].label}: ${pct(v)}`}
          >
            {v >= 6 && <span>{pct(v)}</span>}
          </button>
        ))}
      </div>
      <ul className="endbar-legend">
        {segs.map(({ r, v }) => (
          <li key={r}>
            <button className={focus === r ? 'on' : ''} onClick={() => toggle(r)} aria-pressed={focus === r}>
              <ReasonBadge reason={r} /> <b>{pct(v)}</b>
            </button>
          </li>
        ))}
        {focus && <li><button className="link-btn" onClick={() => setFocus(null)}>اعرض الكل</button></li>}
      </ul>
    </section>
  )
}

// Section under the bar: every item of the chosen end type, through linked products, merged by name.
function EndItems({ productId, reason, unit, onClose }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [all, setAll] = useState(false)
  const [openKey, setOpenKey] = useState(null)
  useEffect(() => {
    setData(null)
    setError('')
    setAll(false)
    api(`/products/${productId}/ends/${reason}`).then(setData).catch((e) => setError(e.message))
  }, [productId, reason])
  const r = REASONS[reason]
  const LIMIT = 15
  const items = data ? (all ? data.items : data.items.slice(0, LIMIT)) : []
  return (
    <section className={`end-items r-${reason}`} aria-live="polite">
      <div className="end-items-head">
        <h2><ReasonBadge reason={reason} /> {data ? `${pct(data.total)} من سعر الـ${unit}` : ''}</h2>
        <button className="link-btn" onClick={onClose}>إخفاء</button>
      </div>
      <p className="muted small">
        كل بنود «{r.label}» اللي سعر الـ{unit} بيوصلها، حتى جوه المنتجات المربوطة، ومجمّعة بالاسم.
        {data && ` ${data.count} بند.`}
      </p>
      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="muted">بنجمّع البنود…</p>}
      {data && (
        <ol className="ei-list">
          {items.map((it) => {
            const key = `${it.name}|${it.spec || ''}`
            const open = openKey === key
            return (
              <li key={key}>
                <div className="ei-row">
                  <span className="ei-name"><b>{it.name}</b>{it.spec && <span className="spec"> {it.spec}</span>}</span>
                  <span className="bar"><i style={{ width: `${Math.min((it.share / data.items[0].share) * 100, 100)}%` }} /></span>
                  <b className="ei-num">{pct(it.share)}</b>
                </div>
                <button className="ei-places" onClick={() => setOpenKey(open ? null : key)} aria-expanded={open}>
                  {it.places.length === 1 ? 'مكان واحد' : `${it.places.length} أماكن`} {open ? '▴' : '▾'}
                </button>
                {open && (
                  <ul className="ei-paths">
                    {it.places.map((pl, i) => (
                      <li key={i}><span>{pl.path.join(' › ') || 'مباشرة'}</span><span className="ei-num">{pct(pl.share)}</span></li>
                    ))}
                  </ul>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {data && data.items.length > LIMIT && (
        <button className="btn small-btn" onClick={() => setAll(!all)}>{all ? 'أقل' : `عرض الكل (${data.items.length})`}</button>
      )}
    </section>
  )
}

// Bottom of the page: every source behind the numbers (this product and every product it links to),
// and the data itself as JSON in the import API's shape.
// Readable link text: decoded (Arabic paths show as Arabic), without the scheme.
const prettyUrl = (u) => {
  try { return decodeURI(u).replace(/^https?:\/\//, '') } catch { return u }
}

function SourcesSection({ productId }) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [showJson, setShowJson] = useState(false)
  useEffect(() => {
    setData(null)
    api(`/products/${productId}/export`).then(setData).catch((e) => setError(e.message))
  }, [productId])

  const sources = []
  if (data) {
    const byKey = new Map()
    const add = (src, where) => {
      if (!src) return
      const key = src.url || `${src.title || ''}|${src.note || ''}|${src.date || ''}`
      if (!byKey.has(key)) {
        byKey.set(key, { ...src, where: [] })
        sources.push(byKey.get(key))
      }
      if (where && !byKey.get(key).where.includes(where)) byKey.get(key).where.push(where)
    }
    for (const p of data.products) {
      for (const src of p.sources || []) add(src, p.name)
      const walk = (nodes, trail) => nodes.forEach((n) => {
        if (n.source) add(n.source, [...trail, n.name].join(' › '))
        if (n.children) walk(n.children, [...trail, n.name])
      })
      walk(p.breakdown, [p.name])
    }
  }
  const withUrl = sources.filter((s) => s.url)
  const json = data ? JSON.stringify(data, null, 2) : ''

  return (
    <section className="sources" aria-labelledby="sources-h">
      <h2 id="sources-h">المصادر</h2>
      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="muted">بنحمّل المصادر…</p>}
      {data && (
        <>
          <p className="muted small">
            مصادر الأرقام في المنتج ده وفي كل المنتجات المربوطة بيه ({data.products.length} منتج).
            {withUrl.length === 0 && ' لسه مفيش مصادر منشورة بروابط: النسب الحالية تقديرية لحد ما يتعمل بحث.'}
          </p>
          <ol className="src-list">
            {sources.map((src, i) => (
              <li key={i}>
                <div>
                  {[src.title && <b key="t">{src.title}</b>, src.note && <span key="n">{src.note}</span>, src.date && <span key="d" className="muted">{src.date}</span>]
                    .filter(Boolean)
                    .map((el, i) => <span key={i}>{i > 0 && ' · '}{el}</span>)}
                </div>
                {src.url && <a className="src-url" href={src.url} target="_blank" rel="noreferrer noopener" title={src.url}>{prettyUrl(src.url)}</a>}
                {src.where.length > 0 && (
                  <div className="muted small-where">
                    {src.where.length > 3 ? `${src.where.slice(0, 3).join('، ')} و${src.where.length - 3} غيرهم` : src.where.join('، ')}
                  </div>
                )}
              </li>
            ))}
          </ol>
          <div className="json-tools">
            <h3>البيانات (JSON)</h3>
            <p className="muted small">نفس الشكل اللي بيقبله API الاستيراد، فيه المنتج ده وكل المنتجات المربوطة بيه.</p>
            <div className="tools">
              <button className="btn" onClick={() => setShowJson(!showJson)} aria-expanded={showJson}>{showJson ? 'إخفاء JSON' : 'عرض JSON'}</button>
            </div>
            {showJson && <pre className="json" dir="ltr">{json}</pre>}
          </div>
        </>
      )}
    </section>
  )
}

// End of the page: related topics for the visitor. Planned ones are marked «قريبًا» until researched.
function Suggestions({ list }) {
  if (!list?.length) return null
  return (
    <section className="suggest" aria-labelledby="suggest-h">
      <h2 id="suggest-h">اقتراحات تشوفها</h2>
      <ul className="suggest-grid">
        {list.map((s, i) => (
          <li key={i} className={s.linkedProduct ? 'ready' : 'planned'}>
            {s.linkedProduct ? (
              <Link to={`/products/${s.linkedProduct.id}`}>
                <b>{s.title}</b>
                {s.note && <span className="muted">{s.note}</span>}
                <span className="s-tag go">افتح ←</span>
              </Link>
            ) : (
              <div>
                <b>{s.title}</b>
                {s.note && <span className="muted">{s.note}</span>}
                <span className="s-tag soon">قريبًا</span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

function flatten(nodes, path = [], out = []) {
  for (const n of nodes) {
    out.push({ ...n, depth: path.length, path: [...path, n.name].join(' › ') })
    if (n.children) flatten(n.children, [...path, n.name], out)
  }
  return out
}

function exportExcel(data) {
  const { product } = data
  const head = ['المستوى', 'المسار', 'البند', 'المواصفة', 'الكمية لكل وحدة', 'وحدة الكمية', 'النسبة من الأب %', `النسبة من سعر الـ${product.unit} %`, 'نهاية الفرع', 'تقديري', 'المصدر']
  const rows = flatten(data.children).map((n) => [
    ['مرحلة', 'مجموعة'][n.depth] || 'بند',
    n.path, n.name, n.spec || '', n.quantity ?? '', n.quantityUnit || '',
    n.percentOfParent, n.percentOfTotal, n.endReason ? REASONS[n.endReason]?.label || '' : '', n.estimate ? 'نعم' : '', (n.source ? [n.source.title, n.source.date, n.source.note, n.source.url].filter(Boolean).join(' · ') : ''),
  ])
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`
  const csv = [[`${product.name} (لكل ${product.unit})`], head, ...rows].map((r) => r.map(esc).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `${product.name} - توزيع السعر.csv` })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function Product() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [expand, setExpand] = useState({ open: false, n: 0 })
  const [params, setParams] = useSearchParams()
  const focus = BAR_ORDER.includes(params.get('end')) ? params.get('end') : null
  const [details, setDetailsRaw] = useState(readDetails)
  const setDetails = (v) => { setDetailsRaw(v); writeDetails(v) }
  // The chosen end type lives in the URL (?end=rent) so the view can be shared.
  const setFocus = (r) => {
    setParams(r ? { end: r } : {}, { replace: true })
    if (r) setExpand((e) => ({ open: true, n: e.n + 1 }))
  }

  useEffect(() => {
    setData(null)
    setError('')
    api(`/products/${id}/breakdown`).then(setData).catch((e) => setError(e.message))
  }, [id])

  if (error) return <div className="page"><p className="error">{error}</p><Link to="/">ارجع للمنتجات</Link></div>
  if (!data) return <div className="page"><p className="muted">بنحمّل التوزيع…</p></div>

  const { product, children } = data
  const unit = product.unit
  document.title = `${product.name}: توزيع سعر الـ${unit}`

  const printPdf = () => {
    setExpand((e) => ({ open: true, n: e.n + 1 }))
    setDetailsRaw(true)
    setTimeout(() => window.print(), 150)
  }

  return (
    <div className="page">
      <nav className="crumbs">
        <Link to="/">المنتجات</Link>
        <span aria-hidden>/</span>
        <span>{product.category?.name}</span>
      </nav>

      <header className="product-head">
        <h1>{product.name}<span className="h1-sub">توزيع سعر الـ{unit}</span></h1>
        {product.description && <p className="desc">{product.description}</p>}
        {product.breakdownDate && <p className="updated muted">تحديث {monthLabel(product.breakdownDate)}</p>}
        <div className="flags">
          {product.status !== 'published' && <span className="flag warn">مسودة</span>}
          {product.reviewStatus === 'pending' && <span className="flag review">مضاف من زائر، لسه ما اتراجعش</span>}
          {(product.incomplete || !data.balanced) && <span className="flag warn">غير مكتمل: في مستوى مجموعه مش 100%</span>}
        </div>
      </header>

      <EndBar totals={data.endTotals} completeness={data.completeness} focus={focus} setFocus={setFocus} />
      {focus && <EndItems productId={id} reason={focus} unit={unit} onClose={() => setFocus(null)} />}

      <section className="tree-panel">
        <div className="panel-head">
          <h2>البنود بالتفصيل</h2>
          <div className="tools no-print">
            <button className="btn" onClick={() => setDetails(!details)} aria-pressed={details}>
              {details ? 'إخفاء التفاصيل' : 'إظهار التفاصيل'}
            </button>
            <button className="btn" onClick={() => setExpand((e) => ({ open: !e.open || !e.n, n: e.n + 1 }))}>
              {expand.open && expand.n ? 'اقفل الكل' : 'افتح الشجرة كلها'}
            </button>
            <button className="btn" onClick={() => exportExcel(data)}>Excel</button>
            <button className="btn" onClick={printPdf}>PDF</button>
          </div>
        </div>
        <div className="legend-cols"><span>من المرحلة</span><span>من سعر الـ{unit}</span></div>
        <ReasonLegend nodes={children} />
        <Details.Provider value={details}>
        <Focus.Provider value={focus}>
        <Expand.Provider value={expand}>
          <ProductSources.Provider value={product.sources || []}>
          <ul className="tree">
            {children.map((s, i) => (
              <Node key={s.id || s.name} node={s} depth={0} unit={unit} color={STAGE_COLORS[i % STAGE_COLORS.length]} />
            ))}
          </ul>
          </ProductSources.Provider>
        </Expand.Provider>
        </Focus.Provider>
        </Details.Provider>
        <p className="footnote">
          كل النسب من السعر النهائي اللي الزبون بيدفعه، من غير أسعار بالجنيه. «من المرحلة» = نصيب البند من مرحلته، و«من سعر الـ{unit}» = نصيبه من سعر الـ{unit} كله. دوس ⓘ جنب أي بند، أو «إظهار التفاصيل»، عشان تشوف نسبته من الأب وكميته ومصدره.
        </p>
      </section>

      <SourcesSection productId={id} />
      <Suggestions list={data.suggestions} />
    </div>
  )
}
