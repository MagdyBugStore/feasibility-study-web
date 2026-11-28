import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, TYPES, fmt } from '../api'

const ORDER = ['labor', 'energy', 'scattered', 'unresolved']

function Anatomy({ stats }) {
  const segs = useMemo(
    () => [...stats.items].sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || b.share - a.share),
    [stats],
  )
  const [hover, setHover] = useState(null)
  return (
    <section className="anatomy" aria-label="توزيع التكلفة على نهايات الفروع">
      <div className="anatomy-bar">
        {segs.map((s) => (
          <span
            key={s.type + s.name}
            className={`seg seg-${s.type} ${hover && hover !== s ? 'dim' : ''}`}
            style={{ flexGrow: s.share }}
            onMouseEnter={() => setHover(s)}
            onMouseLeave={() => setHover(null)}
            title={`${s.name}: ${fmt(s.share)}`}
          />
        ))}
      </div>
      <div className="anatomy-caption">
        {hover ? (
          <span>
            <b>{hover.name}</b> {fmt(hover.share)} من تكلفة المنتج
            {hover.occurrences > 1 && <span className="muted">، ظهر في {hover.occurrences} فروع</span>}
          </span>
        ) : (
          <span className="muted">مرّر على أي جزء من الشريط عشان تشوف البند ونسبته</span>
        )}
      </div>
      <dl className="totals">
        {ORDER.filter((t) => stats.totals[t] > 0).map((t) => (
          <div key={t} className={`total total-${t}`}>
            <dt>{TYPES[t].label}</dt>
            <dd>{fmt(stats.totals[t])}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function Node({ node, depth }) {
  const [open, setOpen] = useState(depth < 1)
  const hasKids = node.children?.length > 0
  const type = node.terminal || 'product'
  return (
    <li className={`node node-${type}`}>
      <div className="node-row">
        {hasKids ? (
          <button className="toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'اقفل الفرع' : 'افتح الفرع'}>
            {open ? '−' : '+'}
          </button>
        ) : (
          <span className="leaf-dot" aria-hidden />
        )}
        <span className="node-name">
          {node.name}
          {node.terminal && <span className="tag">{TYPES[node.terminal].label}</span>}
        </span>
        <span className="node-local" title="نسبته من الأب المباشر">
          <span className="bar"><i style={{ width: `${node.percent}%` }} /></span>
          {fmt(node.percent)}
        </span>
        <span className="node-cum" title="نسبته من المنتج النهائي">{fmt(node.cumulative)}</span>
      </div>
      {hasKids && open && <Children nodes={node.children} depth={depth + 1} />}
    </li>
  )
}

// Display-only grouping: sub-products first, then terminals grouped by type
// (labor / energy / scattered) under a header node that sums its members.
function Children({ nodes, depth }) {
  const products = nodes.filter((n) => !n.terminal)
  const groups = ORDER.map((t) => ({ t, list: nodes.filter((n) => n.terminal === t) })).filter((g) => g.list.length)
  return (
    <ul>
      {products.map((c) => <Node key={c.id} node={c} depth={depth} />)}
      {groups.map(({ t, list }) => <Group key={t} type={t} list={list} depth={depth} />)}
    </ul>
  )
}

function Group({ type, list, depth }) {
  const [open, setOpen] = useState(depth < 1)
  const percent = list.reduce((s, n) => s + n.percent, 0)
  const cumulative = list.reduce((s, n) => s + n.cumulative, 0)
  return (
    <li className={`node group group-${type}`}>
      <div className="node-row">
        <button className="toggle" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'اقفل الفرع' : 'افتح الفرع'}>
          {open ? '−' : '+'}
        </button>
        <span className="node-name">{TYPES[type].label} <span className="muted count">({list.length})</span></span>
        <span className="node-local">
          <span className="bar"><i style={{ width: `${percent}%` }} /></span>
          {fmt(percent)}
        </span>
        <span className="node-cum">{fmt(cumulative)}</span>
      </div>
      {open && (
        <ul>
          {list.map((c) => <Node key={c.id} node={c} depth={depth + 1} />)}
        </ul>
      )}
    </li>
  )
}

export default function Product() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    setData(null)
    api(`/products/${id}/tree`).then(setData).catch((e) => setError(e.message))
  }, [id])

  if (error) return <div className="page"><p className="error">{error}</p><Link to="/">ارجع للمنتجات</Link></div>
  if (!data) return <div className="page"><p className="muted">بنحسب الشجرة…</p></div>

  const { product, stats, tree, threshold } = data
  const byType = (t) => stats.items.filter((i) => i.type === t)

  return (
    <div className="page">
      <nav className="crumbs">
        <Link to="/">المنتجات</Link>
        <span aria-hidden>/</span>
        <span>{product.category?.name}</span>
      </nav>

      <header className="product-head">
        <h1>{product.name}</h1>
        {product.description && <p>{product.description}</p>}
      </header>

      <Anatomy stats={stats} />

      <div className="layout">
        <section className="tree-panel">
          <div className="panel-head">
            <h2>شجرة الاحتياج</h2>
            <div className="legend-cols">
              <span>من الأب</span>
              <span>من المنتج</span>
            </div>
          </div>
          <div className="tree">
            <Children nodes={tree.children} depth={0} />
          </div>
          <p className="footnote">
            أي مدخل نسبته أقل من {threshold}% من الأب المباشر بيقف عنده الفرع ويتحسب مشتت، ونصيبه الفعلي بيدخل في مجموع المنتج.
          </p>
        </section>

        <aside className="side">
          {ORDER.filter((t) => byType(t).length).map((t) => (
            <section key={t} className={`side-block side-${t}`}>
              <h3>{TYPES[t].label} <span>{fmt(stats.totals[t])}</span></h3>
              <ol>
                {byType(t).map((i) => (
                  <li key={i.name}>
                    <span>{i.name}</span>
                    <span className="num">{fmt(i.share)}</span>
                  </li>
                ))}
              </ol>
            </section>
          ))}

          {product.assets.length > 0 && (
            <section className="side-block assets">
              <h3>الأصول اللازمة للإنتاج</h3>
              <ul>
                {product.assets.map((a) => <li key={a}>{a}</li>)}
              </ul>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
