import { createContext, useContext, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, pct, num, STAGE_COLORS, fullName } from '../api'

// { open: bool, n: counter } — bumping n tells every node to open/close.
const Expand = createContext({ open: false, n: 0 })

function sourceText(n) {
  const s = n.source || {}
  return [s.title, s.date, s.note, s.url].filter(Boolean).join(' · ')
}

// Investor line: «علف مركز 19% بروتين: 0.45 كجم لكل لتر، 14.85% من سعر اللتر (45% من الأعلاف)»
function itemLine(n, unit, parentName) {
  const qty = n.quantity != null ? `${num(n.quantity)} ${n.quantityUnit || ''} لكل ${unit}، ` : ''
  return `${fullName(n)}: ${qty}${pct(n.percentOfTotal)} من سعر الـ${unit}` + (parentName ? ` (${pct(n.percentOfParent)} من ${parentName})` : '')
}

function GapNote({ node }) {
  if (node.balanced !== false) return null
  return <span className="gap">{node.gap < 0 ? `باقي ${pct(-node.gap)}` : `زيادة ${pct(node.gap)}`}</span>
}

function Node({ node, depth, unit, parentName, color }) {
  const expand = useContext(Expand)
  const [open, setOpen] = useState(depth < 1)
  const [showSrc, setShowSrc] = useState(false)
  useEffect(() => { if (expand.n) setOpen(expand.open) }, [expand])
  const kids = node.children || []
  const src = sourceText(node)
  const isItem = !kids.length

  return (
    <li className={`node ${isItem ? 'item' : 'group'} depth-${Math.min(depth, 2)}`} style={{ '--c': color }}>
      <div className="node-row">
        {kids.length ? (
          <button className="toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'اقفل' : 'افتح'}>
            {open ? '−' : '+'}
          </button>
        ) : (
          <span className="leaf-dot" aria-hidden />
        )}
        <span className="node-name" title={src || undefined}>
          {isItem ? (
            <span className="line">{itemLine(node, unit, parentName)}</span>
          ) : (
            <>
              <b>{node.name}</b>
              {node.spec && <span className="spec"> {node.spec}</span>}
            </>
          )}
          {node.estimate && <span className="tag est">تقديري</span>}
          {src && (
            <button className="tag src" onClick={() => setShowSrc(!showSrc)} aria-expanded={showSrc}>المصدر</button>
          )}
          {node.linkedProduct && (
            <Link className="tag link" to={`/products/${node.linkedProduct.id}`}>توزيع {node.linkedProduct.name} ←</Link>
          )}
          {!isItem && <GapNote node={node} />}
        </span>
        <span className="node-local" title="النسبة من الأب المباشر">
          <span className="bar"><i style={{ width: `${Math.min(node.percentOfParent, 100)}%` }} /></span>
          {pct(node.percentOfParent)}
        </span>
        <span className="node-cum" title={`النسبة من سعر الـ${unit}`}>{pct(node.percentOfTotal)}</span>
      </div>
      {showSrc && src && (
        <p className="src-detail">
          {node.source.title && <b>{node.source.title}</b>} {node.source.date} {node.source.note}{' '}
          {node.source.url && <a href={node.source.url} target="_blank" rel="noreferrer noopener">{node.source.url}</a>}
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

// Stacked bar of stages; click a stage to see its own split underneath.
function Distribution({ stages, unit }) {
  const [sel, setSel] = useState(0)
  const [hover, setHover] = useState(null)
  const stage = stages[sel]
  const sub = stage?.children || []
  return (
    <section className="dist" aria-label="توزيع السعر على المراحل">
      <div className="dist-bar" role="tablist">
        {stages.map((s, i) => (
          <button
            key={s.id || s.name}
            role="tab"
            aria-selected={i === sel}
            className={`seg ${i === sel ? 'on' : ''}`}
            style={{ flexGrow: s.percentOfTotal, background: STAGE_COLORS[i % STAGE_COLORS.length] }}
            onClick={() => setSel(i)}
            onMouseEnter={() => setHover(s)}
            onMouseLeave={() => setHover(null)}
            title={`${s.name}: ${pct(s.percentOfTotal)}`}
          >
            {s.percentOfTotal >= 7 && <span>{pct(s.percentOfTotal)}</span>}
          </button>
        ))}
      </div>
      <ul className="dist-legend">
        {stages.map((s, i) => (
          <li key={s.id || s.name} className={i === sel ? 'on' : ''}>
            <button onClick={() => setSel(i)}>
              <i style={{ background: STAGE_COLORS[i % STAGE_COLORS.length] }} />
              {s.name} <b>{pct(s.percentOfTotal)}</b>
            </button>
          </li>
        ))}
      </ul>
      <p className="dist-caption muted">
        {hover ? `${fullName(hover)}: ${pct(hover.percentOfTotal)} من سعر الـ${unit}` : 'دوس على أي مرحلة عشان تشوف تفصيلها'}
      </p>
      {stage && sub.length > 0 && (
        <div className="dist-sub" style={{ '--c': STAGE_COLORS[sel % STAGE_COLORS.length] }}>
          <h3>{stage.name} <span className="muted">{pct(stage.percentOfTotal)} من سعر الـ{unit}</span></h3>
          {sub.map((c) => (
            <div key={c.id || c.name} className="sub-row">
              <span className="sub-name">{fullName(c)}</span>
              <span className="bar"><i style={{ width: `${Math.min(c.percentOfParent, 100)}%` }} /></span>
              <span className="sub-num">{pct(c.percentOfParent)} <span className="muted">من المرحلة · {pct(c.percentOfTotal)} من الكلي</span></span>
            </div>
          ))}
        </div>
      )}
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
  const head = ['المستوى', 'المسار', 'البند', 'المواصفة', 'الكمية لكل وحدة', 'وحدة الكمية', 'النسبة من الأب %', `النسبة من سعر الـ${product.unit} %`, 'تقديري', 'المصدر']
  const rows = flatten(data.children).map((n) => [
    ['مرحلة', 'مجموعة'][n.depth] || 'بند',
    n.path, n.name, n.spec || '', n.quantity ?? '', n.quantityUnit || '',
    n.percentOfParent, n.percentOfTotal, n.estimate ? 'نعم' : '', sourceText(n),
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

  useEffect(() => {
    setData(null)
    setError('')
    api(`/products/${id}/breakdown`).then(setData).catch((e) => setError(e.message))
  }, [id])

  if (error) return <div className="page"><p className="error">{error}</p><Link to="/">ارجع للمنتجات</Link></div>
  if (!data) return <div className="page"><p className="muted">بنحمّل التوزيع…</p></div>

  const { product, children } = data
  const unit = product.unit
  const anyEstimate = flatten(children).some((n) => n.estimate)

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
        <h1>{product.name}</h1>
        <p className="unit">توزيع سعر الـ<b>{unit}</b> = 100%{product.breakdownDate && <span className="muted"> · نسب {product.breakdownDate}</span>}</p>
        <div className="flags">
          {product.status !== 'published' && <span className="flag warn">مسودة</span>}
          {(product.incomplete || !data.balanced) && <span className="flag warn">غير مكتمل: في مستوى مجموعه مش 100%</span>}
          {anyEstimate && <span className="flag est">فيه نسب تقديرية</span>}
        </div>
        {product.description && <p className="desc">{product.description}</p>}
      </header>

      <Distribution stages={children} unit={unit} />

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
        <Expand.Provider value={expand}>
          <ul className="tree">
            {children.map((s, i) => (
              <Node key={s.id || s.name} node={s} depth={0} unit={unit} color={STAGE_COLORS[i % STAGE_COLORS.length]} />
            ))}
          </ul>
        </Expand.Provider>
        <p className="footnote">
          كل النسب من السعر النهائي اللي الزبون بيدفعه، من غير أسعار بالجنيه. «من الأب» = نصيب البند من البند اللي فوقه
          مباشرةً، و«من الكلي» = نصيبه من سعر الـ{unit} كله. البنود المعلّم عليها «تقديري» نسبها تقديرية؛ مرّر على البند
          أو دوس «المصدر» عشان تشوف مصدره.
        </p>
      </section>
    </div>
  )
}
