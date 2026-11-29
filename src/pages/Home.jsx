import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, imageUrl, bootData, productPath, sizedImage } from '../api'

export default function Home() {
  const pre = bootData()?.page === 'home' ? bootData() : null
  const [cats, setCats] = useState(pre?.categories || [])
  const [products, setProducts] = useState(pre?.products || [])
  const [error, setError] = useState('')

  useEffect(() => {
    if (pre) return
    Promise.all([api('/categories'), api('/products?status=published')])
      .then(([c, p]) => { setCats(c); setProducts(p) })
      .catch((e) => setError(e.message))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="page">
      <header className="masthead">
        <h1>توزيع سعر المنتج</h1>
        <p>
          السعر اللي الزبون بيدفعه، بيتوزّع على إيه بالظبط؟ كل منتج هنا = 100%، متقسم على مراحل سلسلة القيمة،
          وكل مرحلة على بنودها الدقيقة بمواصفتها وكميتها. <b>نسب بس، من غير أسعار</b>، لأن الأسعار بتتغير والنسب بتفضل.
        </p>
      </header>

      {error && <p className="error">{error}. تأكد إن السيرفر شغال وحاول تاني.</p>}
      {!error && !products.length && <p className="muted">مفيش منتجات منشورة لسه.</p>}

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
                    <Link to={productPath(p._id)}>
                      {p.image ? <img className="index-thumb" src={sizedImage(imageUrl(p.image), 120)} alt="" width="44" height="44" loading="lazy" decoding="async" /> : <span className="index-thumb empty" aria-hidden />}
                      <span className="index-name">{p.name}</span>
                      <span className="index-meta">
                        لكل {p.unit}
                        {p.incomplete && ' · غير مكتمل'}
                      </span>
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
