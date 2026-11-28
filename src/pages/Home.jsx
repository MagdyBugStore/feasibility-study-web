import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'

export default function Home() {
  const [cats, setCats] = useState([])
  const [products, setProducts] = useState([])
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([api('/categories'), api('/products')])
      .then(([c, p]) => { setCats(c); setProducts(p) })
      .catch((e) => setError(e.message))
  }, [])

  return (
    <div className="page">
      <header className="masthead">
        <h1>تشريح التكلفة</h1>
        <p>
          افتح أي منتج وتتبّع تكلفته فرعًا فرعًا، لحد ما توصل لأصلها:
          <b className="t-labor"> عمالة</b>، <b className="t-energy">طاقة</b>، أو
          <b className="t-scattered"> مشتت</b> أقل من 1%.
        </p>
      </header>

      {error && <p className="error">{error}. تأكد إن السيرفر شغال وحاول تاني.</p>}

      <div className="index">
        {cats.map((c) => {
          const list = products.filter((p) => p.category?._id === c._id)
          if (!list.length) return null
          return (
            <section key={c._id} className="index-group">
              <h2>{c.name}</h2>
              {c.description && <p className="muted">{c.description}</p>}
              <ul>
                {list.map((p) => (
                  <li key={p._id}>
                    <Link to={`/products/${p._id}`}>
                      <span className="index-name">{p.name}</span>
                      <span className="index-meta">{p.components.length} مدخل مباشر</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
