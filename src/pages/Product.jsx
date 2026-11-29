import { createContext, useContext, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, pct, num, STAGE_COLORS } from '../api'
import { REASONS, REASON_ORDER, ReasonBadge } from '../reasons.jsx'

// { open: bool, n: counter } — bumping n tells every node to open/close.
const Expand = createContext({ open: false, n: 0 })
// End type picked on the top bar (or null): other leaves are dimmed.
const Focus = createContext(null)
const hasReason = (n, r) => (n.children?.length ? n.children.some((c) => hasReason(c, r)) : n.endReason === r)
// Product-level sources, shown for nodes that have none of their own.
const ProductSources = createContext([])

function sourceText(n, fallback) {
  const s = n.source || fallback || {}
  return [s.title, s.date, s.note, s.url, n.estimate ? 'تقديري' : ''].filter(Boolean).join(' · ')
}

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

function Node({ node, depth, unit, parentName, color }) {
  const expand = useContext(Expand)
  const productSources = useContext(ProductSources)
  const focus = useContext(Focus)
  const [open, setOpen] = useState(depth < 1)
  const [showSrc, setShowSrc] = useState(false)
  useEffect(() => { if (expand.n) setOpen(expand.open) }, [expand])
  const kids = node.children || []
  const isItem = !kids.length
  const source = node.source || (isItem ? productSources[0] : null)
  const tip = sourceText(node, isItem ? productSources[0] : null)
  const canPop = Boolean(node.source) || (isItem && (source || node.estimate))
  const linked = node.linkedProduct

  return (
    <li className={`node ${isItem ? 'item' : 'group'} depth-${Math.min(depth, 2)} ${focus && !hasReason(node, focus) ? 'dim' : ''}`} style={{ '--c': color }}>
      <div className="node-row">
        {kids.length ? (
          <button className="toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'اقفل' : 'افتح'}>
            {open ? '−' : '+'}
          </button>
        ) : (
          <span className="leaf-dot" aria-hidden />
        )}
        <span className="node-name" title={tip || undefined}>
          <span className="name-line">
            <b className="n-title">{node.name}{node.spec && <span className="spec"> {node.spec}</span>}</b>
            {isItem && (node.endReason === 'linked' && linked ? (
              <Link to={`/products/${linked.id}`} className="reason-link"><ReasonBadge reason="linked" title={`افتح توزيع ${linked.name}`} /></Link>
            ) : (
              <ReasonBadge reason={node.endReason} />
            ))}
            {linked && node.endReason !== 'linked' && (
              <Link className="tag link" to={`/products/${linked.id}`}>توزيع {linked.name} ←</Link>
            )}
            {canPop && (
              <button className="tag src" onClick={() => setShowSrc(!showSrc)} aria-expanded={showSrc}>المصدر</button>
            )}
            {!isItem && <GapNote node={node} />}
          </span>
          {/* Stages: share of parent = share of the whole, and the bar shows it already. */}
          {depth > 0 && <span className="detail-line">{detailLine(node, unit, parentName)}</span>}
        </span>
        <span className="node-local" title="النسبة من الأب المباشر">
          <span className="bar"><i style={{ width: `${Math.min(node.percentOfParent, 100)}%` }} /></span>
          {pct(node.percentOfParent)}
        </span>
        <span className="node-cum" title={`النسبة من سعر الـ${unit}`}>{pct(node.percentOfTotal)}</span>
      </div>
      {showSrc && canPop && (
        <p className="src-detail">
          {source?.title && <b>{source.title}</b>} {source?.date} {source?.note}{' '}
          {source?.url && <a href={source.url} target="_blank" rel="noreferrer noopener">{source.url}</a>}
          {!source && 'مفيش مصدر منشور للبند ده.'}
          {node.estimate && <span className="est-note"> · تقديري</span>}
        </p>
      )}
      {kids.length > 0 && open && (
        <ul>
          {kids.map((c) => (
            <Node key={c.id || c.name} node={c} depth={depth + 1} unit={unit} parentName={node.name} color={color} />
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
        الفرع بينتهي بس عند واحد من 5: أجر عمالة، طاقة، هامش ربح، إيجار، أو بند مشتّت (أقل من 1% من اللي فوقه).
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

const BAR_ORDER = ['labor', 'energy', 'rent', 'profit', 'scattered', 'linked', 'pending']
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
        <span className="muted">وصل لنهاية: عمالة أو طاقة أو إيجار أو هامش ربح أو مشتّت</span>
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
  const [focus, setFocusRaw] = useState(null)
  const setFocus = (r) => {
    setFocusRaw(r)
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
        <h1>{product.name}<span className="h1-sub">: توزيع سعر الـ{unit}</span></h1>
        {product.description && <p className="desc">{product.description}</p>}
        {product.breakdownDate && <p className="updated muted">تحديث {monthLabel(product.breakdownDate)}</p>}
        <div className="flags">
          {product.status !== 'published' && <span className="flag warn">مسودة</span>}
          {(product.incomplete || !data.balanced) && <span className="flag warn">غير مكتمل: في مستوى مجموعه مش 100%</span>}
        </div>
      </header>

      <EndBar totals={data.endTotals} completeness={data.completeness} focus={focus} setFocus={setFocus} />

      <section className="tree-panel">
        <div className="panel-head">
          <h2>البنود بالتفصيل</h2>
          <div className="tools no-print">
            <button className="btn" onClick={() => setExpand((e) => ({ open: !e.open || !e.n, n: e.n + 1 }))}>
              {expand.open && expand.n ? 'اقفل الكل' : 'افتح الشجرة كلها'}
            </button>
            <button className="btn" onClick={() => exportExcel(data)}>Excel</button>
            <button className="btn" onClick={printPdf}>PDF</button>
          </div>
        </div>
        <div className="legend-cols"><span>من الأب</span><span>من الكلي</span></div>
        <ReasonLegend nodes={children} />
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
        <p className="footnote">
          كل النسب من السعر النهائي اللي الزبون بيدفعه، من غير أسعار بالجنيه. «من الأب» = نصيب البند من البند اللي فوقه
          مباشرةً، و«من الكلي» = نصيبه من سعر الـ{unit} كله. مرّر على البند أو دوس «المصدر» عشان تشوف مصدره.
        </p>
      </section>
    </div>
  )
}
