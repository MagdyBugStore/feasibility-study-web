import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import './index.css'
import Home from './pages/Home.jsx'
import Product from './pages/Product.jsx'

// Counts a page view (people only: bots don't run JS and are counted from the server log).
let firstView = true
function TrackVisits() {
  const { pathname } = useLocation()
  useEffect(() => {
    const body = JSON.stringify({ path: pathname, ref: firstView ? document.referrer : '' })
    firstView = false
    try {
      if (!navigator.sendBeacon?.('/api/visit', body))
        fetch('/api/visit', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => {})
    } catch { /* never break the page for analytics */ }
  }, [pathname])
  return null
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <TrackVisits />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/منتج/:slug" element={<Product />} />
        <Route path="/products/:id" element={<Product />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
