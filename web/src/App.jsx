import { useEffect, useMemo, useState } from 'react'
import brandMetadata from '../../shared/brand_metadata.json'

const SUPERMARKET_COLORS = {
  tienda_inglesa: '#0284c7',
  disco: '#dc2626',
  devoto: '#ea580c',
  geant: '#2563eb',
  tata: '#e11d48',
  frog: '#16a34a',
  el_dorado: '#ca8a04',
  el_clon: '#7c3aed',
  redmarket5: '#b91c1c',
  '5oceanos': '#0369a1',
  artico: '#0891b2',
  congelados_uy: '#2563eb',
  marmatu: '#0d9488',
  portisur: '#4f46e5',
  glacial: '#0284c7',
  quesur: '#d97706',
}

const QUICK_SEARCHES = ['Aceite', 'Yerba', 'Leche', 'Arroz', 'Fideos']
const PRODUCTS_PER_PAGE = 24
function normalizeBrandText(value) {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-UY')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

const KNOWN_BRANDS = [
  ...brandMetadata.knownBrands.map((label) => ({ label, normalized: normalizeBrandText(label) })),
  ...Object.entries(brandMetadata.brandAliases || {}).map(([alias, label]) => ({
    label,
    normalized: normalizeBrandText(alias),
  })),
]
  .sort((a, b) => b.normalized.length - a.normalized.length)
const PRODUCT_LIKE_BRAND_PREFIXES = new Set(
  brandMetadata.productLikePrefixes.map((prefix) => normalizeBrandText(prefix)),
)

function findKnownBrand(value) {
  const normalized = normalizeBrandText(value)
  return (
    KNOWN_BRANDS.find(
      (brand) =>
        normalized === brand.normalized ||
        normalized.startsWith(`${brand.normalized} `) ||
        normalized.endsWith(` ${brand.normalized}`) ||
        normalized.includes(` ${brand.normalized} `),
    )?.label || ''
  )
}

function normalizeBrand(brand, productName = '') {
  const label = (brand || '').trim()
  const knownBrand = findKnownBrand(label)
  if (knownBrand) return knownBrand
  const firstWord = normalizeBrandText(label).split(' ', 1)[0]
  if (PRODUCT_LIKE_BRAND_PREFIXES.has(firstWord)) {
    return findKnownBrand(productName)
  }
  return label
}

function normalizeBrands(brandList) {
  const unique = new Map()
  for (const brand of brandList || []) {
    const label = normalizeBrand(brand)
    if (label) unique.set(label.toLocaleLowerCase('es-UY'), label)
  }
  return [...unique.values()].sort((a, b) => a.localeCompare(b, 'es-UY'))
}

const CANASTA_BASICA_ITEMS = [
  { label: 'Yerba 1 kg', keywords: ['yerba', '1 kg'], fallback: ['yerba'] },
  { label: 'Leche entera 1 L', keywords: ['leche', 'entera'], fallback: ['leche'] },
  { label: 'Arroz blanco 1 kg', keywords: ['arroz', '1 kg'], fallback: ['arroz'] },
  { label: 'Aceite de girasol', keywords: ['aceite', 'girasol'], fallback: ['aceite'] },
  { label: 'Fideos 500 g', keywords: ['fideos', '500'], fallback: ['fideos'] },
  { label: 'Azúcar 1 kg', keywords: ['azucar', '1 kg'], fallback: ['azucar'] },
  { label: 'Harina 1 kg', keywords: ['harina', '1 kg'], fallback: ['harina'] },
  { label: 'Sal', keywords: ['sal'], fallback: ['sal'] },
  { label: 'Pulpa de tomate', keywords: ['pulpa', 'tomate'], fallback: ['tomate'] },
  { label: 'Café', keywords: ['cafe'], fallback: ['cafe'] },
  { label: 'Detergente', keywords: ['detergente'], fallback: ['detergente'] },
  { label: 'Papel higiénico', keywords: ['papel', 'higienico'], fallback: ['papel higienico'] },
]

function getPaginationPages(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1)
  }

  let start = Math.max(2, currentPage - 1)
  let end = Math.min(totalPages - 1, currentPage + 1)
  if (currentPage <= 2) end = Math.min(totalPages - 1, 3)
  if (currentPage >= totalPages - 1) start = Math.max(2, totalPages - 2)

  const pages = [1]
  if (start > 2) pages.push('start-ellipsis')
  for (let page = start; page <= end; page += 1) pages.push(page)
  if (end < totalPages - 1) pages.push('end-ellipsis')
  pages.push(totalPages)
  return pages
}

function formatUYU(value) {
  return `$ ${Number(value).toLocaleString('es-UY', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`
}

function ProductCard({ product, cartQty, onAdd, onChangeQty }) {
  // Índice 0 siempre es el más barato porque la API ordena offers por precio ASC
  const [offerIndex, setOfferIndex] = useState(0)

  useEffect(() => {
    setOfferIndex(0)
  }, [product.id])

  const offers = product.offers || []
  const currentOffer = offers[offerIndex] || offers[0]
  if (!currentOffer) return null

  const totalOffers = offers.length
  const isBest = offerIndex === 0
  const minOffer = offers[0]
  const maxOffer = offers[offers.length - 1]
  const span = Math.max(0.01, maxOffer.price - minOffer.price)
  const diffFromBest = Math.max(0, currentOffer.price - minOffer.price)
  const dotColor = SUPERMARKET_COLORS[currentOffer.supermarket_slug] || '#64748b'
  const image = currentOffer.image_url || offers.find((o) => o.image_url)?.image_url

  function prevSuper() {
    setOfferIndex((prev) => (prev - 1 + totalOffers) % totalOffers)
  }

  function nextSuper() {
    setOfferIndex((prev) => (prev + 1) % totalOffers)
  }

  return (
    <article className="product-card">
      {product.savings > 0 && (
        <span className="savings-sticker" title={`Ahorrás ${formatUYU(product.savings)}`}>
          -{product.savings_pct}%
        </span>
      )}

      <div className="card-body">
        <div className="card-top">
          <div className="card-image-box">
            {image ? (
              <img src={image} alt={product.name} loading="lazy" />
            ) : (
              <span style={{ fontSize: '2.1rem' }}>🛒</span>
            )}
          </div>

          <div className="card-info">
            <div className="card-brand-row">
              <span className="card-brand">
                {normalizeBrand(product.brand, product.name) || 'Sin marca'}
              </span>
              {product.unit_size && <span className="card-size">{product.unit_size}</span>}
            </div>
            <h2 className="card-title" title={product.name}>
              {product.name}
            </h2>
          </div>
        </div>

        {/* Barra de espectro de precios */}
        <div className="spectrum-box">
          <div className="spectrum-labels">
            <span>Mín {formatUYU(minOffer.price)}</span>
            <span className="spectrum-hint">
              {totalOffers > 1 ? `${totalOffers} súpers` : '1 súper'}
            </span>
            <span>Máx {formatUYU(maxOffer.price)}</span>
          </div>

          <div className="spectrum-track">
            {offers.map((off, idx) => {
              const pct =
                totalOffers === 1 || maxOffer.price === minOffer.price
                  ? 50
                  : ((off.price - minOffer.price) / span) * 100
              const color = SUPERMARKET_COLORS[off.supermarket_slug] || '#64748b'
              const isSelected = idx === offerIndex
              const clampedPct = Math.min(96, Math.max(4, pct))
              return (
                <button
                  key={`${off.supermarket_slug}-${idx}`}
                  type="button"
                  onClick={() => setOfferIndex(idx)}
                  title={`${off.supermarket_name}: ${formatUYU(off.price)}`}
                  aria-label={`${off.supermarket_name}: ${formatUYU(off.price)}`}
                  className={`spectrum-dot ${isSelected ? 'selected' : ''}`}
                  style={{
                    left: `calc(${clampedPct}% - ${isSelected ? 8 : 6}px)`,
                    backgroundColor: color,
                  }}
                />
              )
            })}
          </div>

          <div className="spectrum-selected-row">
            <div className="super-pill">
              <span className="super-dot" style={{ backgroundColor: dotColor }} />
              <span className="super-name-text">{currentOffer.supermarket_name}</span>
              {isBest ? (
                <span className="best-inline-tag">★ MEJOR</span>
              ) : (
                <span className="diff-inline-tag">+{formatUYU(diffFromBest)}</span>
              )}
            </div>

            {totalOffers > 1 && (
              <div className="step-arrows">
                <button
                  type="button"
                  className="arrow-btn"
                  onClick={prevSuper}
                  aria-label="Supermercado anterior"
                  title="Supermercado anterior"
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="arrow-btn"
                  onClick={nextSuper}
                  aria-label="Siguiente supermercado"
                  title="Siguiente supermercado"
                >
                  ›
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Etiqueta colgante del borde del estante */}
      <div className={`shelf-price-tag ${isBest ? 'is-best' : ''}`}>
        <div>
          <div className="price-figures">
            <span className="price-value">{formatUYU(currentOffer.price)}</span>
            {currentOffer.list_price && (
              <span className="list-price">{formatUYU(currentOffer.list_price)}</span>
            )}
          </div>
          {currentOffer.unit_price && (
            <span className="unit-price">
              {formatUYU(currentOffer.unit_price)} / {currentOffer.unit_label}
            </span>
          )}
        </div>

        <div className="tag-actions">
          <a
            className="go-store-btn"
            href={currentOffer.url}
            target="_blank"
            rel="noreferrer"
            title={`Ver en ${currentOffer.supermarket_name}`}
          >
            Ir ↗
          </a>

          {cartQty > 0 ? (
            <div className="qty-control">
              <button
                type="button"
                className="qty-btn"
                onClick={() => onChangeQty(product.id, cartQty - 1)}
                aria-label="Restar"
              >
                −
              </button>
              <span className="qty-num">{cartQty}</span>
              <button
                type="button"
                className="qty-btn"
                onClick={() => onChangeQty(product.id, cartQty + 1)}
                aria-label="Sumar"
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="add-cart-btn"
              onClick={() => onAdd(product)}
            >
              + Ticket
            </button>
          )}
        </div>
      </div>
    </article>
  )
}

function ProductPagination({ currentPage, pageSize, totalItems, onPageChange }) {
  const totalPages = Math.ceil(totalItems / pageSize)
  if (totalPages <= 1) return null

  const firstItem = (currentPage - 1) * pageSize + 1
  const lastItem = Math.min(currentPage * pageSize, totalItems)
  const pages = getPaginationPages(currentPage, totalPages)

  return (
    <nav className="pagination-wrap" aria-label="Paginación de productos">
      <span className="pagination-summary">
        Mostrando <strong>{firstItem}–{lastItem}</strong> de{' '}
        <strong>{totalItems.toLocaleString('es-UY')}</strong> productos
      </span>
      <div className="pagination-controls">
        <button
          type="button"
          className="page-arrow"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          aria-label="Página anterior"
        >
          ‹ <span>Anterior</span>
        </button>
        {pages.map((page) =>
          typeof page === 'number' ? (
            <button
              key={page}
              type="button"
              className={`page-number ${page === currentPage ? 'active' : ''}`}
              onClick={() => onPageChange(page)}
              aria-label={`Ir a página ${page}`}
              aria-current={page === currentPage ? 'page' : undefined}
            >
              {page}
            </button>
          ) : (
            <span key={page} className="page-ellipsis" aria-hidden="true">…</span>
          ),
        )}
        <button
          type="button"
          className="page-arrow"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          aria-label="Página siguiente"
        >
          <span>Siguiente</span> ›
        </button>
      </div>
    </nav>
  )
}

export default function App() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [brands, setBrands] = useState([])
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [selectedBrand, setSelectedBrand] = useState('')
  const [selectedArticle, setSelectedArticle] = useState('')
  const [sortBy, setSortBy] = useState('min_price')
  const [currentPage, setCurrentPage] = useState(1)
  const [activeTab, setActiveTab] = useState('shop')
  const [recipes, setRecipes] = useState([])
  const [allCatalogProducts, setAllCatalogProducts] = useState([])
  const [recipeQuery, setRecipeQuery] = useState('')
  const [recipeCategory, setRecipeCategory] = useState('')
  const [loading, setLoading] = useState(true)
  const [scraping, setScraping] = useState(false)
  const [staticMode, setStaticMode] = useState(false)
  const [staticCatalog, setStaticCatalog] = useState(null)
  const [message, setMessage] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const [cartStrategy, setCartStrategy] = useState('two') // 'one' | 'two' | 'split'
  const [cart, setCart] = useState(() => {
    try {
      const saved = localStorage.getItem('super_pepito_cart')
      return saved ? JSON.parse(saved) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem('super_pepito_cart', JSON.stringify(cart))
    } catch {
      // ignore storage errors
    }
  }, [cart])

  function addToCart(product) {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id)
      if (existing) {
        return prev.map((item) =>
          item.id === product.id ? { ...item, qty: item.qty + 1 } : item,
        )
      }
      return [...prev, { ...product, qty: 1 }]
    })
  }

  function updateCartQty(productId, newQty) {
    if (newQty <= 0) {
      setCart((prev) => prev.filter((item) => item.id !== productId))
    } else {
      setCart((prev) =>
        prev.map((item) => (item.id === productId ? { ...item, qty: newQty } : item)),
      )
    }
  }

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.qty, 0),
    [cart],
  )

  const cartSummary = useMemo(() => {
    if (cart.length === 0) {
      return {
        splitTotal: 0,
        ranking: [],
        maxSingleTotal: 0,
        bestOne: null,
        bestTwo: null,
        splitPicks: {},
      }
    }

    let splitTotal = 0
    let maxWorstTotal = 0
    const superMap = {}
    const superNames = {}
    const splitPicks = {}

    for (const item of cart) {
      const offers = item.offers || []
      if (offers.length > 0) {
        splitTotal += offers[0].price * item.qty
        maxWorstTotal += offers[offers.length - 1].price * item.qty
        splitPicks[item.id] = offers[0]
      }
      for (const off of offers) {
        superNames[off.supermarket_slug] = off.supermarket_name
        if (!superMap[off.supermarket_slug]) {
          superMap[off.supermarket_slug] = {
            slug: off.supermarket_slug,
            name: off.supermarket_name,
            total: 0,
            matchedItems: 0,
          }
        }
        superMap[off.supermarket_slug].total += off.price * item.qty
        superMap[off.supermarket_slug].matchedItems += 1
      }
    }

    const ranking = Object.values(superMap).sort(
      (a, b) => b.matchedItems - a.matchedItems || a.total - b.total,
    )

    const bestOne = ranking[0] || null

    // Calcular mejor combinación de máximo 2 supermercados
    const slugs = Object.keys(superNames)
    let bestTwo = null
    if (slugs.length >= 2) {
      for (let i = 0; i < slugs.length; i++) {
        for (let j = i + 1; j < slugs.length; j++) {
          const s1 = slugs[i]
          const s2 = slugs[j]
          let total = 0
          let covered = 0
          const picks = {}
          for (const item of cart) {
            const offers = item.offers || []
            const pairOffers = offers.filter(
              (o) => o.supermarket_slug === s1 || o.supermarket_slug === s2,
            )
            if (pairOffers.length > 0) {
              covered += 1
              total += pairOffers[0].price * item.qty
              picks[item.id] = pairOffers[0]
            } else if (offers.length > 0) {
              total += offers[0].price * item.qty
              picks[item.id] = offers[0]
            }
          }
          if (
            !bestTwo ||
            covered > bestTwo.covered ||
            (covered === bestTwo.covered && total < bestTwo.total)
          ) {
            bestTwo = {
              pair: [superNames[s1], superNames[s2]],
              slugs: [s1, s2],
              total,
              covered,
              picks,
            }
          }
        }
      }
    } else if (bestOne) {
      bestTwo = {
        pair: [bestOne.name],
        slugs: [bestOne.slug],
        total: bestOne.total,
        covered: bestOne.matchedItems,
        picks: splitPicks,
      }
    }

    return {
      splitTotal,
      ranking,
      maxSingleTotal: maxWorstTotal,
      bestOne,
      bestTwo,
      splitPicks,
    }
  }, [cart])

  async function loadCategories() {
    try {
      const [catRes, brandRes] = await Promise.all([
        fetch('/api/categories'),
        fetch('/api/brands'),
      ])
      if (catRes.ok && brandRes.ok) {
        setCategories(await catRes.json())
        setBrands(normalizeBrands(await brandRes.json()))
        return
      }
      throw new Error('API no disponible')
    } catch {
      try {
        const res = await fetch('./data/catalog.json')
        if (!res.ok) throw new Error('Sin catalog.json')
        const data = await res.json()
        setStaticMode(true)
        setStaticCatalog(data)
        setCategories(data.categories || [])
        setBrands(normalizeBrands(data.brands))
      } catch (err) {
        console.error('Error cargando filtros:', err)
      }
    }
  }

  async function loadProducts() {
    setLoading(true)
    if (staticMode && staticCatalog) {
      const qLower = query.trim().toLowerCase()
      const filtered = (staticCatalog.products || []).filter((p) => {
        if (qLower) {
          const inName = (p.name || '').toLowerCase().includes(qLower)
          const inBrand = normalizeBrand(p.brand, p.name).toLowerCase().includes(qLower)
          if (!inName && !inBrand) return false
        }
        if (selectedCategory && p.category !== selectedCategory) return false
        if (
          selectedBrand &&
          normalizeBrand(p.brand, p.name).toLocaleLowerCase('es-UY') !==
            normalizeBrand(selectedBrand).toLocaleLowerCase('es-UY')
        ) {
          return false
        }
        return true
      })
      setProducts(filtered)
      setMessage('')
      setLoading(false)
      return
    }

    try {
      const params = new URLSearchParams()
      if (query.trim()) params.set('q', query.trim())
      if (selectedCategory) params.set('category', selectedCategory)
      if (selectedBrand) params.set('brand', selectedBrand)

      const res = await fetch(`/api/products?${params.toString()}`)
      if (!res.ok) throw new Error('Error consultando productos')
      const data = await res.json()
      setProducts(data)
      setMessage('')
    } catch {
      try {
        const res = await fetch('./data/catalog.json')
        if (!res.ok) throw new Error('Sin catalog.json')
        const data = await res.json()
        setStaticMode(true)
        setStaticCatalog(data)
        setCategories(data.categories || [])
        setBrands(normalizeBrands(data.brands))
        setProducts(data.products || [])
        setMessage('')
      } catch {
        setMessage('No se pudo conectar con la API de Python ni con el catálogo estático.')
      }
    } finally {
      setLoading(false)
    }
  }

  async function handleScrapeNow() {
    if (staticMode) {
      setMessage(
        'En la versión web pública los precios se actualizan cuando corrés el scraper y volvés a subir.',
      )
      return
    }
    setScraping(true)
    setMessage('Actualizando precios desde los supermercados de Montevideo...')
    try {
      const params = new URLSearchParams()
      if (query.trim()) params.set('q', query.trim())
      const res = await fetch(`/api/scrape?${params.toString()}`, { method: 'POST' })
      if (res.ok) {
        setTimeout(() => {
          loadProducts()
          loadCategories()
          setScraping(false)
        }, 3500)
      } else {
        setScraping(false)
      }
    } catch {
      setScraping(false)
      setMessage('Error al iniciar la actualización.')
    }
  }

  useEffect(() => {
    loadCategories()
    fetch('./data/recipes.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => setRecipes(Array.isArray(data) ? data : []))
      .catch(() => {})
    fetch('./data/catalog.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.products)) {
          setAllCatalogProducts(data.products)
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts()
    }, 220)
    return () => clearTimeout(timer)
  }, [query, selectedCategory, selectedBrand, staticMode])

  useEffect(() => {
    setCurrentPage(1)
  }, [query, selectedCategory, selectedBrand, selectedArticle, sortBy])

  useEffect(() => {
    setSelectedArticle('')
  }, [query, selectedCategory, selectedBrand])

  const sortedProducts = useMemo(() => {
    const copy = [...products]
    if (sortBy === 'min_price') {
      copy.sort((a, b) => a.min_price - b.min_price)
    } else if (sortBy === 'unit_price') {
      copy.sort(
        (a, b) =>
          (a.min_unit_price ?? Number.MAX_SAFE_INTEGER) -
          (b.min_unit_price ?? Number.MAX_SAFE_INTEGER),
      )
    } else if (sortBy === 'savings') {
      copy.sort((a, b) => b.savings - a.savings || a.min_price - b.min_price)
    } else {
      copy.sort((a, b) => a.name.localeCompare(b.name))
    }
    return copy
  }, [products, sortBy])

  const articleOptions = useMemo(() => {
    if (!selectedBrand) return []
    const brand = selectedBrand.trim().toLocaleLowerCase('es-UY')
    const articles = new Map()
    for (const product of products) {
      if (
        normalizeBrand(product.brand, product.name).trim().toLocaleLowerCase('es-UY') !== brand
      ) continue
      const key = product.ingredient_key?.trim().toLocaleLowerCase('es-UY') || 'otros'
      const words = key === 'otros' ? [] : key.replace(/[_-]+/g, ' ').split(/\s+/)
      const label =
        key === 'otros'
          ? 'Otros artículos'
          : words.map((word, index) =>
              index === 0 ? word.charAt(0).toLocaleUpperCase('es-UY') + word.slice(1) : word,
            ).join(' ')
      articles.set(key, label)
    }
    return [...articles].map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es-UY'))
  }, [products, selectedBrand])

  const displayedProducts = useMemo(
    () =>
      selectedArticle
        ? sortedProducts.filter(
            (product) =>
              (product.ingredient_key?.trim().toLocaleLowerCase('es-UY') || 'otros') ===
              selectedArticle,
          )
        : sortedProducts,
    [sortedProducts, selectedArticle],
  )

  const totalPages = Math.max(1, Math.ceil(displayedProducts.length / PRODUCTS_PER_PAGE))
  const activePage = Math.min(currentPage, totalPages)
  const visibleProducts = useMemo(
    () =>
      displayedProducts.slice(
        (activePage - 1) * PRODUCTS_PER_PAGE,
        activePage * PRODUCTS_PER_PAGE,
      ),
    [displayedProducts, activePage],
  )

  // Agrupar los productos visibles por pasillo/categoría.
  const shelfGroups = useMemo(() => {
    if (visibleProducts.length === 0) return []
    const groupsMap = {}
    for (const product of visibleProducts) {
      const category = product.category || 'Almacén General'
      if (!groupsMap[category]) groupsMap[category] = []
      groupsMap[category].push(product)
    }
    return Object.entries(groupsMap).map(([title, items], index) => ({
      title,
      aisleNumber: index + 1,
      items,
    }))
  }, [visibleProducts])

  // Ticker de mayores brechas del día
  const tickerText = useMemo(() => {
    const source = allCatalogProducts.length > 0 ? allCatalogProducts : products
    const topDeals = [...source]
      .filter((p) => p.savings_pct > 0 && p.offers && p.offers.length > 1)
      .sort((a, b) => b.savings_pct - a.savings_pct)
      .slice(0, 4)

    if (topDeals.length === 0) {
      return 'Comparando precios en tiempo real entre supermercados de Montevideo · Tocá cualquier punto de la barra para comparar'
    }

    return topDeals
      .map((p) => {
        const minO = p.offers[0]
        const maxO = p.offers[p.offers.length - 1]
        return `${p.name.slice(0, 32)}: ${formatUYU(minO.price)} en ${minO.supermarket_name} vs ${formatUYU(maxO.price)} en ${maxO.supermarket_name} (-${p.savings_pct}%)`
      })
      .join('  ·  ')
  }, [allCatalogProducts, products])

  const filteredRecipes = useMemo(() => {
    const q = recipeQuery.trim().toLowerCase()
    return recipes.filter((r) => {
      if (recipeCategory && r.category !== recipeCategory) return false
      if (q) {
        const inTitle = (r.title || '').toLowerCase().includes(q)
        const inDesc = (r.description || '').toLowerCase().includes(q)
        const inIng = (r.ingredients || []).some((i) => i.toLowerCase().includes(q))
        if (!inTitle && !inDesc && !inIng) return false
      }
      return true
    })
  }, [recipes, recipeQuery, recipeCategory])

  const recipeCategories = useMemo(
    () => Array.from(new Set(recipes.map((r) => r.category).filter(Boolean))),
    [recipes],
  )

  const basketData = useMemo(() => {
    const source = allCatalogProducts.length > 0 ? allCatalogProducts : products
    if (source.length === 0) return { items: [], minTotal: 0, ranking: [] }

    const picked = []
    const usedIds = new Set()

    for (const entry of CANASTA_BASICA_ITEMS) {
      const findBest = (kws) =>
        source
          .filter((p) => {
            if (usedIds.has(p.id)) return false
            const text = `${p.name || ''} ${p.unit_size || ''}`.toLowerCase()
            return kws.every((kw) => text.includes(kw))
          })
          .sort(
            (a, b) =>
              (b.offers?.length || 0) - (a.offers?.length || 0) || a.min_price - b.min_price,
          )[0]

      const match = findBest(entry.keywords) || findBest(entry.fallback)
      if (match) {
        usedIds.add(match.id)
        picked.push({ ...match, basketLabel: entry.label })
      }
    }

    const minTotal = picked.reduce((sum, p) => sum + (p.min_price || 0), 0)
    const superMap = {}
    for (const prod of picked) {
      for (const off of prod.offers || []) {
        if (!superMap[off.supermarket_slug]) {
          superMap[off.supermarket_slug] = {
            slug: off.supermarket_slug,
            name: off.supermarket_name,
            total: 0,
            count: 0,
          }
        }
        superMap[off.supermarket_slug].total += off.price
        superMap[off.supermarket_slug].count += 1
      }
    }
    const ranking = Object.values(superMap).sort(
      (a, b) => b.count - a.count || a.total - b.total,
    )

    return { items: picked, minTotal, ranking }
  }, [allCatalogProducts, products])

  function loadBasketToCart() {
    for (const item of basketData.items) {
      addToCart(item)
    }
    setCartOpen(true)
  }

  function searchIngredientPrice(ingredient) {
    setQuery(ingredient)
    setSelectedCategory('')
    setSelectedBrand('')
    setActiveTab('shop')
  }

  const activeCartTotal =
    cartStrategy === 'one'
      ? cartSummary.bestOne?.total || cartSummary.splitTotal
      : cartStrategy === 'two'
        ? cartSummary.bestTwo?.total || cartSummary.splitTotal
        : cartSummary.splitTotal

  const activeCartSavings = Math.max(0, cartSummary.maxSingleTotal - activeCartTotal)

  return (
    <>
      <div className="ticker-bar">
        <div className="ticker-inner">
          <div className="ticker-content">
            <span className="ticker-badge">HOY EN MVD</span>
            <span className="ticker-text" title={tickerText}>
              {tickerText}
            </span>
          </div>
        </div>
      </div>

      <header className="topbar">
        <div className="topbar-inner">
          <div className="store-logo">
            <div className="store-icon">🛒</div>
            <div>
              <div className="store-name-row">
                <span className="store-name">Súper Pepito</span>
                <span className="store-mvd-tag">MVD</span>
              </div>
              <div className="store-sub">Almacén comparador · Góndola + Ticket</div>
            </div>
          </div>

          <div className="nav-tabs">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'shop' ? 'active' : ''}`}
              onClick={() => setActiveTab('shop')}
            >
              🏪 Góndola
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'basket' ? 'active' : ''}`}
              onClick={() => setActiveTab('basket')}
            >
              🧺 Canasta Básica
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'recipes' ? 'active' : ''}`}
              onClick={() => setActiveTab('recipes')}
            >
              🍳 Recetas ({recipes.length})
            </button>
          </div>

          <div className="search-box">
            <svg
              className="search-icon"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              className="search-input"
              type="text"
              placeholder={
                activeTab === 'recipes'
                  ? 'Buscar receta o ingrediente...'
                  : 'Buscar en la góndola (yerba, leche, aceite)...'
              }
              value={activeTab === 'recipes' ? recipeQuery : query}
              onChange={(e) =>
                activeTab === 'recipes'
                  ? setRecipeQuery(e.target.value)
                  : setQuery(e.target.value)
              }
            />
          </div>

          {activeTab === 'shop' && (
            <button className="btn-refresh" onClick={handleScrapeNow} disabled={scraping}>
              <span>{scraping ? '⏳' : '🔄'}</span>
              {scraping ? 'Actualizando...' : 'Actualizar'}
            </button>
          )}

          <button type="button" className="btn-cart" onClick={() => setCartOpen(true)}>
            <span>🧾 Ticket</span>
            <span className="cart-count-pill">{cartCount}</span>
          </button>
        </div>
      </header>

      {activeTab === 'basket' ? (
        <main className="container">
          <section className="basket-hero">
            <div>
              <h1>🧺 Canasta Básica de Montevideo</h1>
              <p>
                Selección automática de {basketData.items.length} productos esenciales comparados
                entre todos los supermercados para que sepas cuánto cuesta hoy el surtido básico.
              </p>
            </div>
            <div className="basket-total-box">
              <span className="basket-total-label">Costo mínimo combinado</span>
              <span className="basket-total-value">{formatUYU(basketData.minTotal)}</span>
              <button
                type="button"
                className="basket-load-btn"
                onClick={loadBasketToCart}
                disabled={basketData.items.length === 0}
              >
                + Cargar canasta al ticket
              </button>
            </div>
          </section>

          {basketData.ranking.length > 0 && (
            <>
              <div className="shelf-header">
                <h2 className="shelf-aisle-sign">
                  🏪 Comparativa comprando la canasta en un solo súper
                </h2>
              </div>
              <div className="basket-ranking">
                {basketData.ranking.slice(0, 6).map((sup, idx) => (
                  <div
                    key={sup.slug}
                    className={`basket-rank-card ${idx === 0 ? 'winner' : ''}`}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <strong>{sup.name}</strong>
                      {idx === 0 && <span className="best-tag">Más barato</span>}
                    </div>
                    <div style={{ fontSize: '1.25rem', fontWeight: 800 }}>
                      {formatUYU(sup.total)}
                    </div>
                    <span style={{ fontSize: '0.74rem', opacity: 0.8 }}>
                      {sup.count}/{basketData.items.length} productos disponibles
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="grid">
            {basketData.items.map((product) => {
              const inCart = cart.find((c) => c.id === product.id)
              return (
                <ProductCard
                  key={product.id}
                  product={product}
                  cartQty={inCart ? inCart.qty : 0}
                  onAdd={addToCart}
                  onChangeQty={updateCartQty}
                />
              )
            })}
          </div>
          <div className="shelf-plank" />
        </main>
      ) : activeTab === 'recipes' ? (
        <>
          <nav className="aisles-bar" aria-label="Categorías de recetas">
            <div className="aisles-inner">
              <span className="aisle-prefix">Recetario:</span>
              <button
                type="button"
                className={`aisle-pill ${recipeCategory === '' ? 'active' : ''}`}
                onClick={() => setRecipeCategory('')}
              >
                Todas las recetas
              </button>
              {recipeCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`aisle-pill ${recipeCategory === cat ? 'active' : ''}`}
                  onClick={() => setRecipeCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </nav>

          <main className="container">
            <div className="toolbar">
              <div className="toolbar-left">
                <h1 className="section-title">🍳 Recetas y Cocina</h1>
                <span className="results-badge">{filteredRecipes.length} recetas</span>
              </div>
            </div>

            <div className="grid">
              {filteredRecipes.map((rec) => (
                <article key={rec.id} className="recipe-card">
                  <div className="recipe-thumb">
                    {rec.thumbnail ? (
                      <img src={rec.thumbnail} alt={rec.title} loading="lazy" />
                    ) : (
                      <span>{rec.type === 'drive' ? '📚' : '📖'}</span>
                    )}
                  </div>

                  <div className="card-info">
                    <div className="card-brand-row">
                      <span className="card-brand">{rec.category}</span>
                      <span className="card-size">
                        {rec.type === 'image'
                          ? 'Imagen'
                          : rec.type === 'pdf'
                            ? 'PDF'
                            : 'Google Drive'}
                      </span>
                    </div>
                    <h2 className="card-title">{rec.title}</h2>
                    <p className="recipe-desc">{rec.description}</p>
                  </div>

                  {rec.ingredients && rec.ingredients.length > 0 && (
                    <div>
                      <div
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          fontFamily: 'var(--mono)',
                          marginBottom: 6,
                        }}
                      >
                        Ver precios de ingredientes:
                      </div>
                      <div className="ing-chips">
                        {rec.ingredients.map((ing) => (
                          <button
                            key={ing}
                            type="button"
                            className="ing-chip"
                            onClick={() => searchIngredientPrice(ing)}
                          >
                            🔍 {ing}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <a
                    className="recipe-open-btn"
                    href={rec.url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {rec.type === 'drive' ? 'Abrir libro en Drive ↗' : 'Ver receta ↗'}
                  </a>
                </article>
              ))}
            </div>
          </main>
        </>
      ) : (
        <>
          <nav className="aisles-bar" aria-label="Pasillos">
            <div className="aisles-inner">
              <span className="aisle-prefix">Pasillos:</span>
              <button
                type="button"
                className={`aisle-pill ${selectedCategory === '' ? 'active' : ''}`}
                onClick={() => setSelectedCategory('')}
              >
                Todos los pasillos
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={`aisle-pill ${selectedCategory === cat ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </nav>

          <main className="container">
            <section className="shop-hero">
              <div className="shop-hero-copy">
                <span className="hero-eyebrow">
                  <span className="hero-live-dot" />
                  Tu mercado, más inteligente
                </span>
                <h1>Comprá mejor.<br />Sin dar mil vueltas.</h1>
                <p>
                  Compará precios de supermercados de Montevideo y encontrá el mejor para cada
                  producto.
                </p>
              </div>
              <div className="shop-hero-card" aria-label="Comparador de precios">
                <span className="hero-card-icon">↗</span>
                <span className="hero-card-label">Una compra más simple</span>
                <strong>Más opciones.<br />Mejores precios.</strong>
                <span className="hero-card-note">Todo en un mismo lugar</span>
              </div>
              <span className="hero-orbit hero-orbit-one" aria-hidden="true" />
              <span className="hero-orbit hero-orbit-two" aria-hidden="true" />
            </section>

            <div className="quick-chips">
              <span className="quick-label">Búsqueda rápida:</span>
              {QUICK_SEARCHES.map((term) => (
                <button
                  key={term}
                  type="button"
                  className={`chip ${query.toLowerCase() === term.toLowerCase() ? 'active' : ''}`}
                  onClick={() =>
                    setQuery(query.toLowerCase() === term.toLowerCase() ? '' : term)
                  }
                >
                  {term}
                </button>
              ))}
              {(query || selectedCategory || selectedBrand) && (
                <button
                  type="button"
                  className="chip"
                  onClick={() => {
                    setQuery('')
                    setSelectedCategory('')
                    setSelectedBrand('')
                  }}
                >
                  ✕ Ver todo
                </button>
              )}
            </div>

            {message && <div className="status-banner">{message}</div>}

            <div className="toolbar">
              <div className="toolbar-left">
                <h1 className="section-title">
                  {query.trim()
                    ? `Resultados para "${query.trim()}"`
                    : selectedCategory || 'Góndola completa'}
                </h1>
                <span className="results-badge">{displayedProducts.length} productos</span>
              </div>

              <div className="toolbar-filters">
                <select
                  className="sort-select brand-select"
                  value={selectedBrand}
                  onChange={(e) => {
                    setSelectedArticle('')
                    setSelectedBrand(e.target.value)
                  }}
                  aria-label="Filtrar por marca"
                >
                  <option value="">Todas las marcas</option>
                  {brands.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>

                <select
                  className="sort-select article-select"
                  value={selectedArticle}
                  onChange={(e) => setSelectedArticle(e.target.value)}
                  disabled={!selectedBrand || loading || articleOptions.length === 0}
                  aria-label="Filtrar por artículo"
                >
                  <option value="">
                    {!selectedBrand
                      ? 'Elegí una marca primero'
                      : loading
                        ? 'Cargando artículos...'
                        : articleOptions.length > 0
                          ? 'Todos los artículos'
                          : 'Sin artículos disponibles'}
                  </option>
                  {articleOptions.map((article) => (
                    <option key={article.value} value={article.value}>
                      {article.label}
                    </option>
                  ))}
                </select>

                <select
                  className="sort-select sort-order-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Ordenar productos"
                >
                  <option value="min_price">Ordenar: Menor precio</option>
                  <option value="unit_price">Ordenar: Menor precio por kg/L</option>
                  <option value="savings">Ordenar: Mayor ahorro</option>
                  <option value="name">Ordenar: Nombre A-Z</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="empty">Ordenando los estantes de la góndola...</div>
            ) : displayedProducts.length === 0 ? (
              <div className="empty">
                No hay productos en este estante. Probá buscar <strong>aceite</strong>,{' '}
                <strong>yerba</strong> o <strong>leche</strong>.
              </div>
            ) : (
              <>
                <ProductPagination
                  currentPage={activePage}
                  pageSize={PRODUCTS_PER_PAGE}
                  totalItems={displayedProducts.length}
                  onPageChange={setCurrentPage}
                />
                <div className="shelves-stack">
                  {shelfGroups.map((group) => (
                    <section key={group.title}>
                      <div className="shelf-header">
                        <span className="shelf-aisle-sign">
                          Pasillo {group.aisleNumber} · {group.title}
                        </span>
                        <span className="shelf-count">
                          {group.items.length} en estante
                        </span>
                      </div>

                      <div className="grid">
                        {group.items.map((product) => {
                          const inCart = cart.find((c) => c.id === product.id)
                          return (
                            <ProductCard
                              key={product.id}
                              product={product}
                              cartQty={inCart ? inCart.qty : 0}
                              onAdd={addToCart}
                              onChangeQty={updateCartQty}
                            />
                          )
                        })}
                      </div>

                      <div className="shelf-plank" />
                    </section>
                  ))}
                </div>
                <ProductPagination
                  currentPage={activePage}
                  pageSize={PRODUCTS_PER_PAGE}
                  totalItems={displayedProducts.length}
                  onPageChange={setCurrentPage}
                />
              </>
            )}

            <footer className="footer">
              Súper Pepito · Almacén comparador de Montevideo (UYU). Tocá los puntos de color en
              cada barra de precios para comparar supermercados al instante.
            </footer>
          </main>
        </>
      )}

      {cartOpen && (
        <div className="drawer-backdrop" onClick={() => setCartOpen(false)}>
          <aside className="receipt-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="receipt-edge-top" />
            <div className="receipt-paper">
              <div className="drawer-header">
                <div>
                  <div className="drawer-header-sub">Ticket Comparativo · MVD</div>
                  <h2>🧾 Tu Changuito ({cartCount})</h2>
                </div>
                <button
                  type="button"
                  className="drawer-close"
                  onClick={() => setCartOpen(false)}
                  aria-label="Cerrar ticket"
                >
                  ✕
                </button>
              </div>

              <div className="drawer-body">
                {cart.length === 0 ? (
                  <div className="empty">
                    Tu ticket está vacío. Agregá productos desde los estantes con{' '}
                    <strong>+ Ticket</strong> para calcular en qué súper te conviene comprar.
                  </div>
                ) : (
                  <>
                    <div className="strategy-box">
                      <div className="strategy-title">
                        <span>Estrategia de compra</span>
                        <span style={{ color: 'var(--stamp-green)' }}>EN VIVO</span>
                      </div>
                      <div className="strategy-grid">
                        <button
                          type="button"
                          className={`strategy-btn ${cartStrategy === 'one' ? 'active' : ''}`}
                          onClick={() => setCartStrategy('one')}
                        >
                          🏪 1 Súper
                          <span className="strategy-sub">
                            {cartSummary.bestOne
                              ? `${cartSummary.bestOne.name}: ${formatUYU(cartSummary.bestOne.total)}`
                              : '$ 0'}
                          </span>
                        </button>
                        <button
                          type="button"
                          className={`strategy-btn ${cartStrategy === 'two' ? 'active' : ''}`}
                          onClick={() => setCartStrategy('two')}
                        >
                          ⚡ 2 Súpers
                          <span className="strategy-sub">
                            {cartSummary.bestTwo
                              ? formatUYU(cartSummary.bestTwo.total)
                              : '$ 0'}
                          </span>
                        </button>
                        <button
                          type="button"
                          className={`strategy-btn ${cartStrategy === 'split' ? 'active' : ''}`}
                          onClick={() => setCartStrategy('split')}
                        >
                          🎯 Libre
                          <span className="strategy-sub">
                            {formatUYU(cartSummary.splitTotal)}
                          </span>
                        </button>
                      </div>
                      <p className="strategy-explain">
                        {cartStrategy === 'two' && cartSummary.bestTwo ? (
                          <>
                            Dividiendo entre{' '}
                            <strong>{cartSummary.bestTwo.pair.join(' + ')}</strong>
                            {cartSummary.bestOne &&
                            cartSummary.bestOne.total > cartSummary.bestTwo.total ? (
                              <>
                                {' '}
                                ahorrás{' '}
                                <strong>
                                  {formatUYU(
                                    cartSummary.bestOne.total - cartSummary.bestTwo.total,
                                  )}
                                </strong>{' '}
                                frente a comprar todo en {cartSummary.bestOne.name}.
                              </>
                            ) : (
                              '.'
                            )}
                          </>
                        ) : cartStrategy === 'one' && cartSummary.bestOne ? (
                          <>
                            Comprando cómodo todo en{' '}
                            <strong>{cartSummary.bestOne.name}</strong> (
                            {cartSummary.bestOne.matchedItems}/{cart.length} prod.).
                          </>
                        ) : (
                          <>Eligiendo el precio más bajo producto por producto sin límite de súpers.</>
                        )}
                      </p>
                    </div>

                    <div className="cart-list">
                      {cart.map((item) => {
                        const offers = item.offers || []
                        let chosenOffer = offers[0]
                        if (cartStrategy === 'one' && cartSummary.bestOne) {
                          chosenOffer =
                            offers.find(
                              (o) => o.supermarket_slug === cartSummary.bestOne.slug,
                            ) || offers[0]
                        } else if (
                          cartStrategy === 'two' &&
                          cartSummary.bestTwo?.picks?.[item.id]
                        ) {
                          chosenOffer = cartSummary.bestTwo.picks[item.id]
                        }
                        const dot =
                          SUPERMARKET_COLORS[chosenOffer?.supermarket_slug] || '#64748b'

                        return (
                          <div key={item.id} className="cart-item">
                            <div className="cart-item-info">
                              <div className="cart-item-name" title={item.name}>
                                {item.name}
                              </div>
                              <div className="cart-item-meta">
                                <span
                                  className="super-dot"
                                  style={{ backgroundColor: dot }}
                                />
                                <span>
                                  {chosenOffer?.supermarket_name || item.cheapest_supermarket} ·{' '}
                                  {formatUYU(chosenOffer?.price ?? item.min_price)} c/u
                                </span>
                              </div>
                            </div>
                            <div className="cart-item-actions">
                              <button
                                type="button"
                                className="mini-btn"
                                onClick={() => updateCartQty(item.id, item.qty - 1)}
                              >
                                −
                              </button>
                              <strong>{item.qty}</strong>
                              <button
                                type="button"
                                className="mini-btn"
                                onClick={() => updateCartQty(item.id, item.qty + 1)}
                              >
                                +
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>

                    <div className="compare-box">
                      <h3 className="compare-title">🏪 Ranking en un solo súper</h3>
                      {cartSummary.ranking.slice(0, 6).map((sup, idx) => (
                        <div
                          key={sup.slug}
                          className={`super-rank-row ${idx === 0 ? 'winner' : ''}`}
                        >
                          <div>
                            <span>{sup.name}</span>{' '}
                            <span style={{ fontSize: '0.68rem', opacity: 0.75 }}>
                              ({sup.matchedItems}/{cart.length})
                            </span>
                          </div>
                          <strong>{formatUYU(sup.total)}</strong>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {cart.length > 0 && (
                <div className="drawer-footer">
                  <div className="receipt-total-row">
                    <span style={{ fontSize: '0.78rem', fontWeight: 800 }}>TOTAL A PAGAR:</span>
                    <span className="receipt-total-big">{formatUYU(activeCartTotal)}</span>
                  </div>
                  <div className="receipt-footer-actions">
                    <div className="rubber-stamp">
                      AHORRÁS {formatUYU(activeCartSavings)}
                    </div>
                    <button
                      type="button"
                      className="clear-cart-btn"
                      onClick={() => setCart([])}
                    >
                      Vaciar ticket
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className="receipt-edge-bottom" />
          </aside>
        </div>
      )}
    </>
  )
}
