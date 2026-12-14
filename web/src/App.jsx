import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import brandMetadata from '../../shared/brand_metadata.json'
import categoryMetadata from '../../shared/category_metadata.json'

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

const SUPERMARKET_LOGOS = {
  tienda_inglesa: 'https://www.tiendainglesa.com.uy/favicon.ico',
  disco: 'https://www.disco.com.uy/img/Disco/logo-header.svg',
  devoto: 'https://www.devoto.com.uy/img/Devoto/logo-header.svg',
  geant: 'https://www.geant.com.uy/img/Geant/logo-header.svg',
  tata: 'https://www.tata.com.uy/favicon-32x32.png',
  frog: 'https://frog.uy/icons/icons_0/favicon-32x32.png',
  el_dorado:
    'https://eldoradouy.vtexassets.com/assets/vtex/assets-builder/eldoradouy.fizzmod-theme/7.0.5/img/logo2___c2f2226cd2891ec61ee83af2b91163cd.svg',
  el_clon:
    'https://f.fcdn.app/assets/commerce/www.elclon.com.uy/bfde_49cf/public/web/img/logo.svg',
  redmarket5: 'https://redmarket5.com.uy/assets/logo_rm5-DKH0VkBU.png',
  '5oceanos':
    'https://f.fcdn.app/assets/commerce/www.5oceanos.com.uy/d30b_a2dd/public/web/img/logo.svg',
  artico:
    'https://f.fcdn.app/assets/commerce/www.tienda.artico.uy/bc45_5a39/public/web/img/logo.svg',
  congelados_uy:
    'https://f.fcdn.app/assets/commerce/congelados.com.uy/ad02_771e/public/web/img/logo.svg',
  marmatu:
    'https://f.fcdn.app/assets/commerce/www.congeladosmarmatu.com.uy/f973_fa44/public/web/img/logo.svg',
  portisur: 'https://www.portisur.com.uy/icons/icons_0/favicon-32x32.png',
  glacial:
    'https://glacial.com.uy/wp-content/uploads/2024/12/icono-sitio-glacial-300x300.png',
  quesur: 'https://quesur.com.uy/wp-content/uploads/2017/07/logosvg_logo-negro.svg',
}

const SUPERMARKET_LOGO_BACKGROUNDS = {
  '5oceanos': '#075681',
  el_clon: '#48405d',
}

// Icono para cada pasillo/categoría según palabras clave (sin importar
// mayúsculas ni tildes). Las reglas más específicas van primero.
const CATEGORY_ICON_RULES = [
  [/todas?|^todos/, '🏪'],
  [/^bebidas con alcohol|bebida blanca|whisky|licor|cerveza/, '🍺'],
  [/^bebidas sin alcohol/, '🥤'],
  [/^lacteos|^lacteo/, '🥛'],
  [/^desayuno/, '🍪'],
  [/^harinas/, '🌾'],
  [/^carniceria/, '🥩'],
  [/^recetas/, '🍲'],
  [/^frutas y verduras/, '🥦'],
  [/pastas dentales|pasta dental/, '🪥'],
  [/accesorios de cocina|cocina/, '🍳'],
  [/aceite/, '🫒'],
  [/acondicionador.*ropa|ropa/, '👕'],
  [/aderez/, '🥄'],
  [/agua/, '💧'],
  [/nutritiv|dietetic|sin tacc/, '🥗'],
  [/almacen/, '🧺'],
  [/aperitiv|sandwich/, '🥪'],
  [/arrolladito/, '🌯'],
  [/arroz/, '🍚'],
  [/avena|cereal|grano/, '🌾'],
  [/azucar|edulcorant|endulzant/, '🫙'],
  [/bebida blanca|whisky|licor/, '🥃'],
  [/bebida|gaseosa|refresco|soda/, '🥤'],
  [/cafe/, '☕'],
  [/^te$/, '🍵'],
  [/yerba/, '🧉'],
  [/jugo/, '🧃'],
  [/cerveza/, '🍺'],
  [/carne vacuna|carniceria|pollo|ave/, '🍗'],
  [/carne/, '🥩'],
  [/porcin|cerdo/, '🐖'],
  [/pescado/, '🐟'],
  [/queso|muzzarella|rallado|blandos|duros y semiduros/, '🧀'],
  [/chocolate/, '🍫'],
  [/gato|perro|mascota/, '🐶'],
  [/condimento|^sal$|sal(?=\s|,|$)/, '🧂'],
  [/congelad/, '❄️'],
  [/conserva|enlatad|envasad|extracto de tomate|pure de tomate|pulpa de tomate/, '🥫'],
  [/tomate/, '🍅'],
  [/salsa/, '🍅'],
  [/copetin|snack/, '🍿'],
  [/crema de leche|mantecas|margarina|untable/, '🧈'],
  [/capilar|shampoo|perfume|perfumeria|talco|mujer/, '🧴'],
  [/desayuno/, '🥐'],
  [/desinfectante/, '🧼'],
  [/limpieza|detergente/, '🧹'],
  [/dulce de leche/, '🍮'],
  [/dulce|postre|gelatina|flan/, '🍮'],
  [/embutido|fiambre|jamon|panceta|salame|fiambreria/, '🍖'],
  [/empanada/, '🥟'],
  [/encurtido/, '🥒'],
  [/esencia/, '🌸'],
  [/factura|panaderia|panificad|masa|reposteria/, '🥐'],
  [/fideos|pasta fresca|pasta seca/, '🍝'],
  [/film|papel/, '🧻'],
  [/fruta/, '🍎'],
  [/frutos secos|semilla/, '🥜'],
  [/gallet/, '🍪'],
  [/gomita|golosina|turron/, '🍬'],
  [/legumbre|poroto/, '🫘'],
  [/harina/, '🌾'],
  [/helado/, '🍦'],
  [/herramienta/, '🔧'],
  [/higiene|jabon|esponja/, '🧼'],
  [/hortaliza|verdura|vegetal/, '🥦'],
  [/huevo/, '🥚'],
  [/iniciador de fuego|parrilla/, '🔥'],
  [/jugueter|juguete|peluche/, '🧸'],
  [/lacteo|leche|yogurt/, '🥛'],
  [/mermelada/, '🍓'],
  [/papa/, '🥔'],
  [/pure/, '🥔'],
  [/pizza/, '🍕'],
  [/rotiseria/, '🍗'],
  [/sopa/, '🍲'],
  [/vinagre/, '🫒'],
  [/especial/, '⭐'],
]

function categoryIcon(category) {
  if (!category) return '🏪'
  const normalized = category
    .toLocaleLowerCase('es-UY')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
  const rule = CATEGORY_ICON_RULES.find(([pattern]) => pattern.test(normalized))
  return rule ? rule[1] : '🛒'
}

function AislesBar({
  ariaLabel,
  prefix,
  allLabel,
  allIcon,
  categories,
  selectedCategory,
  onSelectCategory,
  alwaysShowControls = false,
}) {
  const trackRef = useRef(null)
  const targetScrollRef = useRef(null)
  const resetTargetTimerRef = useRef(null)
  const [hasOverflow, setHasOverflow] = useState(false)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    const overflow = maxScroll > 2
    setHasOverflow(overflow)
    setCanScrollLeft(overflow && el.scrollLeft > 2)
    setCanScrollRight(overflow && el.scrollLeft < maxScroll - 2)
  }, [])

  useEffect(() => {
    updateScrollState()
    const rafId = requestAnimationFrame(updateScrollState)

    let resizeObserver = null
    if (typeof ResizeObserver !== 'undefined' && trackRef.current) {
      resizeObserver = new ResizeObserver(updateScrollState)
      resizeObserver.observe(trackRef.current)
    }
    window.addEventListener('resize', updateScrollState)

    return () => {
      cancelAnimationFrame(rafId)
      if (resizeObserver) resizeObserver.disconnect()
      window.removeEventListener('resize', updateScrollState)
      if (resetTargetTimerRef.current) {
        clearTimeout(resetTargetTimerRef.current)
        resetTargetTimerRef.current = null
      }
    }
  }, [categories.length, updateScrollState])

  useEffect(() => {
    const el = trackRef.current
    const activePill = el?.querySelector('.aisle-pill.active')
    if (!el || !activePill) return
    const pad = 16
    const trackRect = el.getBoundingClientRect()
    const pillRect = activePill.getBoundingClientRect()
    if (pillRect.left < trackRect.left + pad) {
      el.scrollBy({ left: pillRect.left - trackRect.left - pad, behavior: 'smooth' })
    } else if (pillRect.right > trackRect.right - pad) {
      el.scrollBy({ left: pillRect.right - trackRect.right + pad, behavior: 'smooth' })
    }
  }, [selectedCategory, categories.length])

  function scrollByDirection(direction) {
    const el = trackRef.current
    if (!el) return
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth)
    const step = Math.max(220, Math.round(el.clientWidth * 0.72))
    const base = targetScrollRef.current ?? el.scrollLeft
    const nextTarget = Math.min(maxScroll, Math.max(0, base + direction * step))
    targetScrollRef.current = nextTarget
    if (resetTargetTimerRef.current) clearTimeout(resetTargetTimerRef.current)
    resetTargetTimerRef.current = setTimeout(() => {
      targetScrollRef.current = null
    }, 420)
    el.scrollTo({ left: nextTarget, behavior: 'smooth' })
  }

  const showControls = alwaysShowControls || hasOverflow

  return (
    <nav className="aisles-bar" aria-label={ariaLabel}>
      <div className="aisles-inner">
        <span className="aisle-prefix">{prefix}</span>
        {showControls && (
          <button
            type="button"
            className="aisle-nav-btn aisle-nav-prev"
            onClick={() => scrollByDirection(-1)}
            disabled={!canScrollLeft}
            aria-label={`Desplazar ${ariaLabel.toLowerCase()} a la izquierda`}
            title="Desplazar a la izquierda"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
        )}
        <div
          className={`aisles-viewport${canScrollLeft ? ' can-scroll-left' : ''}${canScrollRight ? ' can-scroll-right' : ''}`}
        >
          <div
            className="aisles-track"
            ref={trackRef}
            onScroll={updateScrollState}
            onWheel={() => {
              targetScrollRef.current = null
            }}
            onTouchMove={() => {
              targetScrollRef.current = null
            }}
          >
            <button
              type="button"
              className={`aisle-pill ${selectedCategory === '' ? 'active' : ''}`}
              onClick={() => onSelectCategory('')}
            >
              <span className="aisle-icon" aria-hidden="true">{allIcon}</span>
              {allLabel}
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`aisle-pill ${selectedCategory === cat ? 'active' : ''}`}
                onClick={() => onSelectCategory(cat)}
              >
                <span className="aisle-icon" aria-hidden="true">{categoryIcon(cat)}</span>
                {cat}
              </button>
            ))}
          </div>
        </div>
        {showControls && (
          <button
            type="button"
            className="aisle-nav-btn aisle-nav-next"
            onClick={() => scrollByDirection(1)}
            disabled={!canScrollRight}
            aria-label={`Desplazar ${ariaLabel.toLowerCase()} a la derecha`}
            title="Desplazar a la derecha"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        )}
      </div>
    </nav>
  )
}

function SupermarketLogo({ store }) {
  const [failed, setFailed] = useState(false)
  const initials = store.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toLocaleUpperCase('es-UY')

  if (failed || !SUPERMARKET_LOGOS[store.slug]) {
    return (
      <span className="health-store-logo-fallback" aria-label={`Logo de ${store.name}`}>
        {initials}
      </span>
    )
  }

  return (
    <img
      className="health-store-logo"
      src={SUPERMARKET_LOGOS[store.slug]}
      alt={`Logo de ${store.name}`}
      style={
        SUPERMARKET_LOGO_BACKGROUNDS[store.slug]
          ? { backgroundColor: SUPERMARKET_LOGO_BACKGROUNDS[store.slug] }
          : undefined
      }
      onError={() => setFailed(true)}
    />
  )
}

const SHELF_CAROUSEL_LIMIT = 15

function ShelfCarousel({
  group,
  cart,
  onAdd,
  onChangeQty,
  onSetAlert,
  onShowHistory,
  priceAlerts,
  onViewAll,
}) {
  const trackRef = useRef(null)
  const targetScrollRef = useRef(null)
  const resetTargetTimerRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    const maxScroll = el.scrollWidth - el.clientWidth
    const overflow = maxScroll > 2
    setCanScrollLeft(overflow && el.scrollLeft > 2)
    setCanScrollRight(overflow && el.scrollLeft < maxScroll - 2)
  }, [])

  useEffect(() => {
    updateScrollState()
    const rafId = requestAnimationFrame(updateScrollState)

    let resizeObserver = null
    if (typeof ResizeObserver !== 'undefined' && trackRef.current) {
      resizeObserver = new ResizeObserver(updateScrollState)
      resizeObserver.observe(trackRef.current)
    }
    window.addEventListener('resize', updateScrollState)

    return () => {
      cancelAnimationFrame(rafId)
      if (resizeObserver) resizeObserver.disconnect()
      window.removeEventListener('resize', updateScrollState)
      if (resetTargetTimerRef.current) {
        clearTimeout(resetTargetTimerRef.current)
        resetTargetTimerRef.current = null
      }
    }
  }, [group.items.length, updateScrollState])

  function scrollByDirection(direction) {
    const el = trackRef.current
    if (!el) return
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth)
    const step = Math.max(260, Math.round(el.clientWidth * 0.82))
    const base = targetScrollRef.current ?? el.scrollLeft
    const nextTarget = Math.min(maxScroll, Math.max(0, base + direction * step))
    targetScrollRef.current = nextTarget
    if (resetTargetTimerRef.current) clearTimeout(resetTargetTimerRef.current)
    resetTargetTimerRef.current = setTimeout(() => {
      targetScrollRef.current = null
    }, 420)
    el.scrollTo({ left: nextTarget, behavior: 'smooth' })
  }

  return (
    <section className="shelf-section">
      <div className="shelf-header">
        <div className="shelf-header-left">
          <span className="shelf-aisle-sign">
            Pasillo {group.aisleNumber} · {group.title}
          </span>
          <span className="shelf-count">{group.totalCount} productos</span>
        </div>
        <button
          type="button"
          className="shelf-view-all-btn"
          onClick={() => onViewAll(group.title)}
        >
          Ver todos ({group.totalCount}) ›
        </button>
      </div>

      <div className="shelf-carousel">
        <button
          type="button"
          className="shelf-arrow shelf-arrow-prev"
          onClick={() => scrollByDirection(-1)}
          disabled={!canScrollLeft}
          aria-label={`Ver productos anteriores de ${group.title}`}
          title="Anterior"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="15 18 9 12 15 6" />
          </svg>
        </button>

        <div className="shelf-viewport">
          <div
            className="shelf-track"
            ref={trackRef}
            onScroll={updateScrollState}
            onWheel={() => {
              targetScrollRef.current = null
            }}
            onTouchMove={() => {
              targetScrollRef.current = null
            }}
          >
            {group.items.map((product) => {
              const inCart = cart.find((c) => c.id === product.id)
              return (
                <ProductCard
                  key={product.id}
                  product={product}
                  cartQty={inCart ? inCart.qty : 0}
                  onAdd={onAdd}
                  onChangeQty={onChangeQty}
                  onSetAlert={onSetAlert}
                  onShowHistory={onShowHistory}
                  trackedAlert={priceAlerts.some(
                    (alert) => String(alert.productId) === String(product.id),
                  )}
                />
              )
            })}
            {group.totalCount > group.items.length && (
              <button
                type="button"
                className="shelf-more-card"
                onClick={() => onViewAll(group.title)}
              >
                <span className="shelf-more-icon" aria-hidden="true">→</span>
                <strong>Ver los {group.totalCount} productos</strong>
                <span>de {group.title}</span>
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          className="shelf-arrow shelf-arrow-next"
          onClick={() => scrollByDirection(1)}
          disabled={!canScrollRight}
          aria-label={`Seguir viendo productos de ${group.title}`}
          title="Siguiente"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="9 18 15 12 9 6" />
          </svg>
        </button>
      </div>

      <div className="shelf-plank" />
    </section>
  )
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

const CATEGORY_ALIASES = new Map(
  Object.entries(categoryMetadata.categoryAliases || {}).flatMap(([alias, canonical]) => [
    [normalizeBrandText(alias), canonical],
    [normalizeBrandText(canonical), canonical],
  ]),
)

const SUBCATEGORY_ALIASES = new Map(
  Object.entries(categoryMetadata.subCategoryAliases || {}).map(([alias, canonical]) => [
    normalizeBrandText(alias),
    canonical,
  ]),
)

const GENERIC_CATEGORIES = new Set([
  '',
  'general',
  'otros',
  'almacen',
  'desayuno y dulces',
  'recetas pastas y carnes',
])

function normalizeSubCategory(category) {
  const label = (category || '').trim()
  if (!label) return ''
  return SUBCATEGORY_ALIASES.get(normalizeBrandText(label)) || label
}

function inferSubCategory(productName, rawCategory) {
  const normCat = normalizeBrandText(rawCategory)
  if (GENERIC_CATEGORIES.has(normCat) && productName) {
    const normTitle = normalizeBrandText(productName)
    if (/\byerba\b/.test(normTitle)) return 'Yerba'
    if (
      /^(?:cafe|nescafe|bracafe|capuccino|cappuccino|capsulas?\s+de\s+cafe)\b/.test(normTitle) ||
      (/\bcafe\b/.test(normTitle) &&
        !/\b(?:gallet|alfajor|caramelo|bombones|chocolate|licor|helado|crema|yogur|leche|torta|postre|budin|esencia)\b/.test(
          normTitle,
        ))
    ) {
      return 'Café'
    }
    if (
      /^(?:te|infusion)\b/.test(normTitle) &&
      !/\b(?:yerba|detergente|shampoo|jabon|gallet|helado|bebida|jugo)\b/.test(normTitle)
    ) {
      return 'Té'
    }
  }
  return normalizeSubCategory(rawCategory)
}

function normalizeCategory(category) {
  const label = (category || '').trim()
  if (!label) return ''
  return CATEGORY_ALIASES.get(normalizeBrandText(label)) || label
}

function normalizeProductCategory(product) {
  if (!product) return ''
  return normalizeCategory(inferSubCategory(product.name, product.category))
}

function normalizeCategories(categoryList) {
  const unique = new Map()
  for (const category of categoryList || []) {
    const label = normalizeCategory(category)
    if (label) unique.set(normalizeBrandText(label), label)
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

function formatLocalDate(value) {
  if (!value) return 'Sin fecha'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString('es-UY', { dateStyle: 'medium', timeStyle: 'short' })
}

function readStoredJson(key, fallback) {
  try {
    const stored = localStorage.getItem(key)
    return stored ? JSON.parse(stored) : fallback
  } catch {
    return fallback
  }
}

function PriceAlertModal({ product, initialTarget, onClose, onSave }) {
  const [targetPrice, setTargetPrice] = useState(
    initialTarget ? String(initialTarget) : String(product.min_price || ''),
  )
  const [error, setError] = useState('')

  function submit(event) {
    event.preventDefault()
    const target = Number(targetPrice)
    if (!Number.isFinite(target) || target <= 0) {
      setError('Ingresá un precio mayor que cero.')
      return
    }
    onSave(target)
  }

  return (
    <div className="feature-modal-backdrop" onClick={onClose}>
      <section
        className="feature-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="price-alert-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="feature-modal-close" onClick={onClose} aria-label="Cerrar">
          ×
        </button>
        <span className="feature-eyebrow">ALERTA DE PRECIO</span>
        <h2 id="price-alert-title">Seguir este producto</h2>
        <p className="feature-modal-product">{product.name}</p>
        <form onSubmit={submit}>
          <label className="feature-field">
            Avisarme cuando cueste menos de
            <span className="feature-price-input">
              <span>$</span>
              <input
                autoFocus
                type="number"
                min="0.01"
                step="any"
                value={targetPrice}
                onChange={(event) => {
                  setTargetPrice(event.target.value)
                  setError('')
                }}
              />
            </span>
          </label>
          {error && <span className="feature-error">{error}</span>}
          <p className="feature-note">
            La alerta se revisa cuando abrís la aplicación. Podés activar una notificación del
            navegador desde la pestaña Alertas.
          </p>
          <div className="feature-modal-actions">
            <button type="button" className="feature-secondary-btn" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="feature-primary-btn">
              Guardar alerta
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function PriceHistoryModal({ product, onClose }) {
  const offers = product.offers || []
  const [selectedSlug, setSelectedSlug] = useState(offers[0]?.supermarket_slug || '')
  useEffect(() => {
    setSelectedSlug(offers[0]?.supermarket_slug || '')
  }, [product.id, product.offers])

  const offer = offers.find((item) => item.supermarket_slug === selectedSlug) || offers[0]
  const storedHistory = offer?.price_history || []
  const points = storedHistory.length
    ? storedHistory
    : offer
      ? [{ price: offer.price, recorded_at: offer.last_scraped_at }]
      : []
  const chartWidth = 640
  const chartHeight = 250
  const padding = 34
  const prices = points.map((point) => Number(point.price))
  const minPrice = Math.min(...prices)
  const maxPrice = Math.max(...prices)
  const priceRange = Math.max(1, maxPrice - minPrice)
  const chartPoints = points.map((point, index) => {
    const x =
      padding +
      (points.length <= 1
        ? (chartWidth - padding * 2) / 2
        : (index / (points.length - 1)) * (chartWidth - padding * 2))
    const y =
      chartHeight -
      padding -
      ((Number(point.price) - minPrice) / priceRange) * (chartHeight - padding * 2)
    return { x, y, ...point }
  })

  return (
    <div className="feature-modal-backdrop" onClick={onClose}>
      <section
        className="feature-modal history-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="price-history-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="feature-modal-close" onClick={onClose} aria-label="Cerrar">
          ×
        </button>
        <span className="feature-eyebrow">EVOLUCIÓN DE PRECIOS</span>
        <h2 id="price-history-title">{product.name}</h2>
        {offers.length > 1 && (
          <label className="history-store-select">
            Supermercado
            <select value={selectedSlug} onChange={(event) => setSelectedSlug(event.target.value)}>
              {offers.map((item) => (
                <option key={item.supermarket_slug} value={item.supermarket_slug}>
                  {item.supermarket_name}
                </option>
              ))}
            </select>
          </label>
        )}
        {points.length > 0 ? (
          <>
            <div className="history-chart-wrap">
              <svg
                className="history-chart"
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                role="img"
                aria-label={`Historial de precios en ${offer?.supermarket_name}`}
              >
                <line
                  x1={padding}
                  y1={chartHeight - padding}
                  x2={chartWidth - padding}
                  y2={chartHeight - padding}
                  className="history-axis"
                />
                <line
                  x1={padding}
                  y1={padding}
                  x2={padding}
                  y2={chartHeight - padding}
                  className="history-axis"
                />
                {chartPoints.length > 1 && (
                  <polyline
                    points={chartPoints.map(({ x, y }) => `${x},${y}`).join(' ')}
                    className="history-line"
                  />
                )}
                {chartPoints.map((point, index) => (
                  <circle
                    key={`${point.recorded_at}-${index}`}
                    cx={point.x}
                    cy={point.y}
                    r="5"
                    className="history-point"
                  >
                    <title>
                      {formatLocalDate(point.recorded_at)} · {formatUYU(point.price)}
                    </title>
                  </circle>
                ))}
                <text x={padding} y="20" className="history-label">
                  {formatUYU(maxPrice)}
                </text>
                <text x={padding} y={chartHeight - 8} className="history-label">
                  {formatUYU(minPrice)}
                </text>
              </svg>
            </div>
            {storedHistory.length < 2 && (
              <p className="feature-note">
                Todavía no hay suficientes cambios guardados para ver una tendencia. El historial
                crecerá con las próximas actualizaciones del catálogo.
              </p>
            )}
            <div className="history-list">
              {[...points].reverse().map((point, index) => (
                <div className="history-row" key={`${point.recorded_at}-${index}`}>
                  <span>{formatLocalDate(point.recorded_at)}</span>
                  <strong>{formatUYU(point.price)}</strong>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="empty">No hay puntos de precio disponibles para este producto.</div>
        )}
      </section>
    </div>
  )
}

function ProductCard({
  product,
  cartQty,
  onAdd,
  onChangeQty,
  onSetAlert,
  onShowHistory,
  trackedAlert,
}) {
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
            <div className="product-card-tools">
              <button
                type="button"
                className={`product-tool-btn ${trackedAlert ? 'active' : ''}`}
                onClick={() => onSetAlert(product)}
                title={trackedAlert ? 'Editar alerta de precio' : 'Crear alerta de precio'}
              >
                🔔 {trackedAlert ? 'Siguiendo' : 'Avisarme'}
              </button>
              <button
                type="button"
                className="product-tool-btn"
                onClick={() => onShowHistory(product)}
                title="Ver evolución de precios"
              >
                ↗ Historial
              </button>
            </div>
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

// --- Menú del día (autoalimentado desde el repo cocina / ¿Qué Cocino Hoy?) ---
// El feed son los shards data/index/*.json que el sitio ¿Qué Cocino Hoy?
// publica desde el repo programacion-uruguay/cocina (ese repo es privado,
// por eso el navegador lee la copia pública en quecocinohoy.uy).
const QUECOCINO_SITE = 'https://quecocinohoy.uy'
const QUECOCINO_FEED_SHARDS = [0, 1, 2, 3].map(
  (i) => `${QUECOCINO_SITE}/data/index/${String(i).padStart(2, '0')}.json`,
)
const MENU_MOMENTOS = [
  { id: 'desayuno', label: 'Desayuno', emoji: '☀️', timeHint: '07:00 – 10:00' },
  { id: 'almuerzo', label: 'Almuerzo', emoji: '🍽️', timeHint: '12:00 – 14:30' },
  { id: 'merienda', label: 'Merienda', emoji: '🧉', timeHint: '16:30 – 18:30' },
  { id: 'cena', label: 'Cena', emoji: '🌙', timeHint: '20:00 – 22:00' },
]

function todayKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function hashString(text) {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

// 2 recetas por momento, elegidas con semilla = fecha de hoy:
// el menú es el mismo para todos durante el día y cambia solo al día siguiente.
function pickMenuDelDia(allRecipes, dateKey) {
  const menu = []
  for (const momento of MENU_MOMENTOS) {
    const pool = allRecipes.filter((r) => r && (r.momento || r.moment) === momento.id && r.id)
    const picked = [...pool]
      .sort((a, b) => hashString(`${dateKey}:${a.id}`) - hashString(`${dateKey}:${b.id}`))
      .slice(0, 2)
    for (const recipe of picked) menu.push({ momento: momento.id, recipe })
  }
  return menu
}

function menuRecipeThumb(recipe) {
  if (!recipe) return ''
  if (recipe.imageUrl) return recipe.imageUrl
  const match = String(recipe.videoUrl || '').match(/[?&]v=([\w-]{6,})/)
  return match ? `https://img.youtube.com/vi/${match[1]}/hqdefault.jpg` : ''
}

function menuRecipeUrl(recipe) {
  return `${QUECOCINO_SITE}/receta.html?id=${encodeURIComponent(recipe.id)}`
}

export default function App() {
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [brands, setBrands] = useState([])
  const [query, setQuery] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('')
  const [selectedSubCategory, setSelectedSubCategory] = useState('')
  const [selectedBrand, setSelectedBrand] = useState('')
  const [selectedArticle, setSelectedArticle] = useState('')
  const [sortBy, setSortBy] = useState('min_price')
  const [currentPage, setCurrentPage] = useState(1)
  const [activeTab, setActiveTab] = useState('shop')
  const [recipes, setRecipes] = useState([])
  const [menuDelDia, setMenuDelDia] = useState([])
  const [menuDelDiaLoading, setMenuDelDiaLoading] = useState(true)
  const [allCatalogProducts, setAllCatalogProducts] = useState([])
  const [catalogData, setCatalogData] = useState(null)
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
    return readStoredJson('super_pepito_cart', [])
  })
  const [priceAlerts, setPriceAlerts] = useState(() => {
    const stored = readStoredJson('super_pepito_price_alerts', [])
    return Array.isArray(stored) ? stored : []
  })
  const [savedLists, setSavedLists] = useState(() => {
    const stored = readStoredJson('super_pepito_saved_lists', [])
    return Array.isArray(stored) ? stored : []
  })
  const [notificationsEnabled, setNotificationsEnabled] = useState(() =>
    typeof Notification !== 'undefined' &&
    Notification.permission === 'granted' &&
    readStoredJson('super_pepito_notifications', false) === true,
  )
  const [alertProduct, setAlertProduct] = useState(null)
  const [historyProduct, setHistoryProduct] = useState(null)
  const [savedListName, setSavedListName] = useState('')
  const [selectedSavedListId, setSelectedSavedListId] = useState('')
  const [savedListMessage, setSavedListMessage] = useState('')

  useEffect(() => {
    try {
      localStorage.setItem('super_pepito_cart', JSON.stringify(cart))
    } catch {
      // ignore storage errors
    }
  }, [cart])

  useEffect(() => {
    try {
      localStorage.setItem('super_pepito_price_alerts', JSON.stringify(priceAlerts))
    } catch {
      console.error('No se pudieron guardar las alertas de precio.')
    }
  }, [priceAlerts])

  useEffect(() => {
    try {
      localStorage.setItem('super_pepito_saved_lists', JSON.stringify(savedLists))
    } catch {
      console.error('No se pudieron guardar las listas de compras.')
    }
  }, [savedLists])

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

  function savePriceAlert(targetPrice) {
    setPriceAlerts((previous) => {
      const current = previous.find((alert) => String(alert.productId) === String(alertProduct.id))
      const nextAlert = {
        id: current?.id || `${Date.now()}-${alertProduct.id}`,
        productId: alertProduct.id,
        name: alertProduct.name,
        targetPrice,
        notified: false,
        createdAt: current?.createdAt || new Date().toISOString(),
      }
      return current
        ? previous.map((alert) =>
            String(alert.productId) === String(alertProduct.id) ? nextAlert : alert,
          )
        : [...previous, nextAlert]
    })
    setAlertProduct(null)
  }

  function removePriceAlert(alertId) {
    setPriceAlerts((previous) => previous.filter((alert) => alert.id !== alertId))
  }

  async function enablePriceNotifications() {
    if (typeof Notification === 'undefined') {
      setMessage('Este navegador no permite notificaciones.')
      return
    }
    let permission
    try {
      permission = await Notification.requestPermission()
    } catch (error) {
      console.error('No se pudo solicitar permiso para notificaciones:', error)
      setMessage('No se pudo solicitar permiso para notificaciones en este navegador.')
      return
    }
    const enabled = permission === 'granted'
    setNotificationsEnabled(enabled)
    try {
      localStorage.setItem('super_pepito_notifications', String(enabled))
    } catch {
      console.error('No se pudo guardar la preferencia de notificaciones.')
    }
    if (!enabled) {
      setMessage(
        'No se habilitaron las notificaciones. Podés seguir viendo las alertas en esta pestaña.',
      )
    }
  }

  function saveShoppingList() {
    const name = savedListName.trim()
    if (!name || cart.length === 0) {
      setSavedListMessage(
        cart.length === 0
          ? 'Agregá productos al ticket para guardar una lista.'
          : 'Escribí un nombre para la lista.',
      )
      return
    }
    const existing = savedLists.find((list) => list.id === selectedSavedListId)
    const list = {
      id: existing?.id || `${Date.now()}`,
      name,
      savedAt: new Date().toISOString(),
      items: cart.map((item) => ({
        productId: item.id,
        qty: item.qty,
        product: item,
      })),
    }
    setSavedLists((previous) =>
      existing
        ? previous.map((saved) => (saved.id === existing.id ? list : saved))
        : [...previous, list],
    )
    setSelectedSavedListId(list.id)
    setSavedListMessage(`Lista “${name}” guardada.`)
  }

  function loadShoppingList(list) {
    const productsById = new Map(
      [...allCatalogProducts, ...products].map((product) => [String(product.id), product]),
    )
    setCart(
      list.items
        .map((item) => {
          const currentProduct = productsById.get(String(item.productId)) || item.product
          return currentProduct ? { ...currentProduct, qty: item.qty } : null
        })
        .filter(Boolean),
    )
    setSelectedSavedListId(list.id)
    setSavedListName(list.name)
    setSavedListMessage(`Lista “${list.name}” cargada.`)
  }

  function deleteShoppingList(listId) {
    setSavedLists((previous) => previous.filter((list) => list.id !== listId))
    if (selectedSavedListId === listId) setSelectedSavedListId('')
    setSavedListMessage('Lista eliminada.')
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
      const maxAvailablePrice = offers[offers.length - 1]?.price
      for (const off of offers) {
        superNames[off.supermarket_slug] = off.supermarket_name
        if (!superMap[off.supermarket_slug]) {
          superMap[off.supermarket_slug] = {
            slug: off.supermarket_slug,
            name: off.supermarket_name,
            total: 0,
            matchedItems: 0,
            maxComparableTotal: 0,
          }
        }
        superMap[off.supermarket_slug].total += off.price * item.qty
        superMap[off.supermarket_slug].matchedItems += 1
        superMap[off.supermarket_slug].maxComparableTotal += maxAvailablePrice * item.qty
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
          let maxComparableTotal = 0
          const picks = {}
          for (const item of cart) {
            const offers = item.offers || []
            const pairOffers = offers.filter(
              (o) => o.supermarket_slug === s1 || o.supermarket_slug === s2,
            )
            if (pairOffers.length > 0) {
              covered += 1
              total += pairOffers[0].price * item.qty
              maxComparableTotal += pairOffers[pairOffers.length - 1].price * item.qty
              picks[item.id] = pairOffers[0]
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
              maxComparableTotal,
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
        maxComparableTotal: bestOne.maxComparableTotal,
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
        setCategories(normalizeCategories(await catRes.json()))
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
        setCatalogData(data)
        setCategories(normalizeCategories(data.categories))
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
        if (selectedCategory && normalizeProductCategory(p) !== selectedCategory) return false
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
        setCatalogData(data)
        setCategories(normalizeCategories(data.categories))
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
          setCatalogData(data)
          setAllCatalogProducts(data.products)
        }
      })
      .catch(() => {})
  }, [])

  // Menú del día: se autoalimenta desde el repo cocina (GitHub) y rota cada día.
  // Se guarda en caché con la fecha de hoy; al cambiar el día se vuelve a bajar.
  useEffect(() => {
    const dateKey = todayKey()
    const cacheKey = `menu_del_dia:${dateKey}`
    try {
      const cached = readStoredJson(cacheKey, null)
      if (Array.isArray(cached) && cached.length > 0) {
        setMenuDelDia(cached)
        setMenuDelDiaLoading(false)
        return
      }
    } catch {
      // sin caché: se baja el feed igual
    }
    let cancelled = false
    Promise.all(
      QUECOCINO_FEED_SHARDS.map((url) =>
        fetch(url)
          .then((r) => (r.ok ? r.json() : []))
          .then((data) => (Array.isArray(data) ? data : []))
          .catch(() => []),
      ),
    )
      .then((shards) => {
        if (cancelled) return
        const menu = pickMenuDelDia(shards.flat(), dateKey)
        setMenuDelDia(menu)
        if (menu.length > 0) {
          try {
            localStorage.setItem(cacheKey, JSON.stringify(menu))
          } catch {
            // caché llena/no disponible: el menú se recalcula en la próxima visita
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setMenuDelDiaLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts()
    }, 220)
    return () => clearTimeout(timer)
  }, [query, selectedCategory, selectedBrand, staticMode])

  useEffect(() => {
    setCurrentPage(1)
  }, [query, selectedCategory, selectedSubCategory, selectedBrand, selectedArticle, sortBy])

  useEffect(() => {
    setSelectedArticle('')
  }, [query, selectedCategory, selectedBrand])

  useEffect(() => {
    setSelectedSubCategory('')
  }, [query, selectedCategory])

  const alertProductsById = useMemo(() => {
    const source = allCatalogProducts.length > 0 ? allCatalogProducts : products
    return new Map(source.map((product) => [String(product.id), product]))
  }, [allCatalogProducts, products])

  useEffect(() => {
    if (
      !notificationsEnabled ||
      typeof Notification === 'undefined' ||
      Notification.permission !== 'granted'
    ) {
      return
    }

    const reachedAlerts = priceAlerts.filter((alert) => {
      const product = alertProductsById.get(String(alert.productId))
      return (
        !alert.notified &&
        product &&
        Number(product.min_price) < Number(alert.targetPrice)
      )
    })
    if (reachedAlerts.length === 0) return

    const notifiedIds = []
    for (const alert of reachedAlerts) {
      const product = alertProductsById.get(String(alert.productId))
      try {
        new Notification('Súper Pepito: llegó a tu precio', {
          body: `${product.name}: ${formatUYU(product.min_price)} (objetivo ${formatUYU(alert.targetPrice)})`,
        })
        notifiedIds.push(alert.id)
      } catch (error) {
        console.error('No se pudo mostrar la notificación de precio:', error)
      }
    }
    if (notifiedIds.length > 0) {
      setPriceAlerts((previous) =>
        previous.map((alert) =>
          notifiedIds.includes(alert.id) ? { ...alert, notified: true } : alert,
        ),
      )
    }
  }, [alertProductsById, notificationsEnabled, priceAlerts])

  const scraperHealth = useMemo(() => {
    if (catalogData?.scraper_health) {
      return { ...catalogData.scraper_health, isFallback: false }
    }

    const storeStats = new Map()
    for (const product of allCatalogProducts) {
      for (const offer of product.offers || []) {
        const stats = storeStats.get(offer.supermarket_slug) || {
          slug: offer.supermarket_slug,
          name: offer.supermarket_name,
          offer_count: 0,
          last_updated_at: null,
        }
        stats.offer_count += 1
        if (
          offer.last_scraped_at &&
          (!stats.last_updated_at || offer.last_scraped_at > stats.last_updated_at)
        ) {
          stats.last_updated_at = offer.last_scraped_at
        }
        storeStats.set(offer.supermarket_slug, stats)
      }
    }
    const stores = catalogData?.supermarkets || [...storeStats.values()]
    return {
      latest_session: null,
      isFallback: true,
      supermarkets: stores.map((store) => {
        const stats = storeStats.get(store.slug)
        return {
          ...store,
          offer_count: Number(store.offer_count ?? stats?.offer_count ?? 0),
          last_updated_at: store.last_updated_at || stats?.last_updated_at || null,
          last_checked_at: stats?.last_updated_at || null,
          last_result: '',
          last_error: '',
          last_search_url: '',
        }
      }),
    }
  }, [allCatalogProducts, catalogData])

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

  const brandOptions = useMemo(() => {
    const source =
      staticCatalog?.products || (allCatalogProducts.length > 0 ? allCatalogProducts : null)
    if (!source || source.length === 0) return brands

    const qLower = query.trim().toLowerCase()
    const unique = new Map()
    for (const product of source) {
      if (qLower) {
        const inName = (product.name || '').toLowerCase().includes(qLower)
        const inBrand = normalizeBrand(product.brand, product.name).toLowerCase().includes(qLower)
        if (!inName && !inBrand) continue
      }
      if (selectedCategory && normalizeProductCategory(product) !== selectedCategory) continue
      if (
        selectedSubCategory &&
        (inferSubCategory(product.name, product.category) || 'Otros') !== selectedSubCategory
      ) {
        continue
      }
      const label = normalizeBrand(product.brand, product.name)
      if (label) unique.set(label.toLocaleLowerCase('es-UY'), label)
    }
    return [...unique.values()].sort((a, b) => a.localeCompare(b, 'es-UY'))
  }, [staticCatalog, allCatalogProducts, brands, query, selectedCategory, selectedSubCategory])

  useEffect(() => {
    if (!selectedBrand || brandOptions.length === 0) return
    const selectedNorm = normalizeBrand(selectedBrand).toLocaleLowerCase('es-UY')
    const stillValid = brandOptions.some((b) => b.toLocaleLowerCase('es-UY') === selectedNorm)
    if (!stillValid) {
      setSelectedBrand('')
      setSelectedArticle('')
    }
  }, [brandOptions, selectedBrand])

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

  const subCategoryOptions = useMemo(() => {
    if (!selectedCategory) return []
    const counts = new Map()
    for (const product of sortedProducts) {
      const sub = inferSubCategory(product.name, product.category) || 'Otros'
      counts.set(sub, (counts.get(sub) || 0) + 1)
    }
    return [...counts.entries()]
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => a.label.localeCompare(b.label, 'es-UY'))
  }, [sortedProducts, selectedCategory])

  const displayedProducts = useMemo(() => {
    let list = sortedProducts
    if (selectedSubCategory) {
      list = list.filter(
        (product) => (inferSubCategory(product.name, product.category) || 'Otros') === selectedSubCategory,
      )
    }
    if (selectedArticle) {
      list = list.filter(
        (product) =>
          (product.ingredient_key?.trim().toLocaleLowerCase('es-UY') || 'otros') === selectedArticle,
      )
    }
    return list
  }, [sortedProducts, selectedSubCategory, selectedArticle])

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
      const category = normalizeProductCategory(product) || 'Almacén General'
      if (!groupsMap[category]) groupsMap[category] = []
      groupsMap[category].push(product)
    }
    return Object.entries(groupsMap).map(([title, items], index) => ({
      title,
      aisleNumber: index + 1,
      items,
    }))
  }, [visibleProducts])

  const isOverviewMode =
    !selectedCategory && !query.trim() && !selectedBrand && !selectedArticle

  const allAisleShelves = useMemo(() => {
    if (!isOverviewMode || sortedProducts.length === 0) return []
    const groupsMap = new Map()
    for (const product of sortedProducts) {
      const category = normalizeProductCategory(product) || 'Almacén General'
      if (!groupsMap.has(category)) groupsMap.set(category, [])
      groupsMap.get(category).push(product)
    }
    return [...groupsMap.entries()].map(([title, items], index) => ({
      title,
      aisleNumber: index + 1,
      totalCount: items.length,
      items: items.slice(0, SHELF_CAROUSEL_LIMIT),
    }))
  }, [isOverviewMode, sortedProducts])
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

  const activeCartSavings = Math.max(
    0,
    cartStrategy === 'one' && cartSummary.bestOne
      ? cartSummary.bestOne.maxComparableTotal - cartSummary.bestOne.total
      : cartStrategy === 'two' && cartSummary.bestTwo
        ? cartSummary.bestTwo.maxComparableTotal - cartSummary.bestTwo.total
        : cartSummary.maxSingleTotal - cartSummary.splitTotal,
  )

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
            <button
              type="button"
              className={`nav-tab ${activeTab === 'alerts' ? 'active' : ''}`}
              onClick={() => setActiveTab('alerts')}
            >
              🔔 Alertas
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'health' ? 'active' : ''}`}
              onClick={() => setActiveTab('health')}
            >
              📊 Estado
            </button>
          </div>

          {activeTab !== 'alerts' && activeTab !== 'health' && <div className="search-box">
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
          </div>}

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
                  onSetAlert={setAlertProduct}
                  onShowHistory={setHistoryProduct}
                  trackedAlert={priceAlerts.some(
                    (alert) => String(alert.productId) === String(product.id),
                  )}
                />
              )
            })}
          </div>
          <div className="shelf-plank" />
        </main>
      ) : activeTab === 'recipes' ? (
        <>
          <AislesBar
            ariaLabel="Categorías de recetas"
            prefix="Recetario:"
            allLabel="Todas las recetas"
            allIcon="🍳"
            categories={recipeCategories}
            selectedCategory={recipeCategory}
            onSelectCategory={setRecipeCategory}
          />

          <main className="container">
            <section className="menu-del-dia" aria-label="Menú del día">
              <div className="menu-promo">
                <img
                  className="menu-chef"
                  src="./img/chef-que-cocino-hoy.webp"
                  alt="El chef de ¿Qué Cocino Hoy?"
                />
                <div className="menu-promo-copy">
                  <span className="menu-eyebrow">⭐ PROMO DEL CHEF ⭐</span>
                  <h2>🍳 Menú del día</h2>
                  <p className="menu-date">
                    Hoy es{' '}
                    {new Date().toLocaleDateString('es-UY', {
                      weekday: 'long',
                      day: 'numeric',
                      month: 'long',
                    })}
                    . ¡Mirá lo que te preparé para todo el día!
                  </p>
                  <div className="menu-promo-actions">
                    <a
                      className="menu-site-btn"
                      href={QUECOCINO_SITE}
                      target="_blank"
                      rel="noreferrer"
                    >
                      🌐 quecocinohoy.uy ↗
                    </a>
                    <span className="menu-auto-badge">
                      📅 Cambia solo cada día · desde ¿Qué Cocino Hoy?
                    </span>
                  </div>
                </div>
                <span className="menu-speech" aria-hidden="true">
                  ¡Hoy cocinás vos! 👨‍🍳
                </span>
              </div>

              {menuDelDiaLoading && menuDelDia.length === 0 ? (
                <p className="menu-loading">👨‍🍳 El chef está eligiendo las recetas de hoy…</p>
              ) : (
                <div className="menu-groups">
                  {MENU_MOMENTOS.map((momento) => {
                    const items = menuDelDia.filter((item) => item.momento === momento.id)
                    return (
                      <div key={momento.id} className="menu-group">
                        <h3 className="menu-group-title">
                          <span aria-hidden="true">{momento.emoji}</span> {momento.label}
                          <span className="menu-group-time">{momento.timeHint}</span>
                        </h3>
                        {items.length === 0 ? (
                          <p className="menu-empty">Sin receta hoy 🥺</p>
                        ) : (
                          items.map(({ recipe }) => (
                            <a
                              key={recipe.id}
                              className="menu-card"
                              href={menuRecipeUrl(recipe)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              <span className="menu-card-thumb">
                                {menuRecipeThumb(recipe) ? (
                                  <img
                                    src={menuRecipeThumb(recipe)}
                                    alt={recipe.title}
                                    loading="lazy"
                                  />
                                ) : (
                                  <span aria-hidden="true">{momento.emoji}</span>
                                )}
                              </span>
                              <span className="menu-card-info">
                                <span className="menu-card-title">{recipe.title}</span>
                                {recipe.description && (
                                  <span className="menu-card-desc">{recipe.description}</span>
                                )}
                                <span className="menu-card-meta">
                                  ⏱️ {(recipe.prepMinutes || 0) + (recipe.cookMinutes || 0)} min
                                  {recipe.difficulty ? ` · ${recipe.difficulty}` : ''}
                                  {recipe.categoria ? ` · ${recipe.categoria}` : ''} · Ver en
                                  quecocinohoy.uy ↗
                                </span>
                              </span>
                            </a>
                          ))
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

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
      ) : activeTab === 'alerts' ? (
        <main className="container feature-page">
          <section className="feature-hero">
            <div>
              <span className="feature-eyebrow">TU AHORRO, BAJO CONTROL</span>
              <h1>Alertas de precio</h1>
              <p>
                Guardá un precio objetivo y revisá de un vistazo qué productos ya llegaron a tu
                presupuesto.
              </p>
            </div>
            <div className="feature-hero-action">
              <span className={`notification-indicator ${notificationsEnabled ? 'enabled' : ''}`}>
                {notificationsEnabled ? 'Notificaciones activas' : 'Notificaciones opcionales'}
              </span>
              <button
                type="button"
                className="feature-primary-btn"
                onClick={enablePriceNotifications}
                disabled={notificationsEnabled}
              >
                {notificationsEnabled ? '✓ Activadas' : 'Activar notificaciones'}
              </button>
            </div>
          </section>

          {message && <div className="feature-inline-message" role="status">{message}</div>}

          <div className="feature-section-heading">
            <div>
              <h2>Productos que seguís</h2>
              <p>Las alertas se comprueban al abrir la aplicación.</p>
            </div>
            <span className="feature-count">
              {priceAlerts.length} {priceAlerts.length === 1 ? 'alerta' : 'alertas'}
            </span>
          </div>

          {priceAlerts.length === 0 ? (
            <div className="feature-empty">
              <span>🔔</span>
              <strong>Todavía no seguís ningún precio</strong>
              <p>Usá “Avisarme” en cualquier producto para crear tu primera alerta.</p>
              <button
                type="button"
                className="feature-secondary-btn"
                onClick={() => setActiveTab('shop')}
              >
                Explorar productos
              </button>
            </div>
          ) : (
            <div className="feature-card-grid">
              {priceAlerts.map((alert) => {
                const product = alertProductsById.get(String(alert.productId))
                const currentPrice = product?.min_price
                const reached =
                  Number.isFinite(Number(currentPrice)) &&
                  Number(currentPrice) < Number(alert.targetPrice)
                return (
                  <article className={`alert-card ${reached ? 'reached' : ''}`} key={alert.id}>
                    <div className="alert-card-top">
                      <span className={`alert-state ${reached ? 'reached' : ''}`}>
                        {reached ? '✓ Objetivo alcanzado' : 'En seguimiento'}
                      </span>
                      <button
                        type="button"
                        className="feature-icon-btn"
                        onClick={() => removePriceAlert(alert.id)}
                        aria-label={`Eliminar alerta de ${alert.name}`}
                        title="Eliminar alerta"
                      >
                        ×
                      </button>
                    </div>
                    <h3>{product?.name || alert.name}</h3>
                    <div className="alert-prices">
                      <div>
                        <span>Precio actual</span>
                        <strong>{currentPrice == null ? 'Sin datos' : formatUYU(currentPrice)}</strong>
                      </div>
                      <div>
                        <span>Tu objetivo</span>
                        <strong>{formatUYU(alert.targetPrice)}</strong>
                      </div>
                    </div>
                    <div className="alert-card-actions">
                      {product && (
                        <button
                          type="button"
                          className="feature-secondary-btn"
                          onClick={() => setAlertProduct(product)}
                        >
                          Editar objetivo
                        </button>
                      )}
                      {product && (
                        <button
                          type="button"
                          className="feature-text-btn"
                          onClick={() => setHistoryProduct(product)}
                        >
                          Ver historial
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </main>
      ) : activeTab === 'health' ? (
        <main className="container feature-page">
          <section className="feature-hero health-hero">
            <div>
              <span className="feature-eyebrow">TRANSPARENCIA DEL CATÁLOGO</span>
              <h1>Estado de los precios</h1>
              <p>
                Consultá cuándo se actualizó cada supermercado y cuántas ofertas hay disponibles
                en el catálogo.
              </p>
            </div>
            <div className="health-catalog-date">
              <span>Catálogo publicado</span>
              <strong>{formatLocalDate(catalogData?.generated_at)}</strong>
            </div>
          </section>

          {scraperHealth.isFallback && (
            <div className="health-notice">
              Este catálogo todavía no incluye el detalle de ejecuciones del scraper. Se muestran
              las fechas de los precios disponibles; la próxima exportación agregará el estado por
              supermercado.
            </div>
          )}

          {scraperHealth.latest_session && (
            <section className="health-session-card">
              <div>
                <span className="feature-eyebrow">ÚLTIMA EJECUCIÓN</span>
                <h2>{formatLocalDate(scraperHealth.latest_session.started_at)}</h2>
              </div>
              <div className="health-session-stats">
                <span>
                  <strong>{scraperHealth.latest_session.items_downloaded || 0}</strong> precios
                  obtenidos
                </span>
                <span
                  className={
                    scraperHealth.latest_session.error_count > 0 ? 'health-error-text' : ''
                  }
                >
                  <strong>{scraperHealth.latest_session.error_count || 0}</strong> errores
                </span>
                <span>{scraperHealth.latest_session.status || 'Sin estado'}</span>
              </div>
            </section>
          )}

          <div className="health-grid">
            {scraperHealth.supermarkets.map((store) => {
              return (
                <article className="health-card" key={store.slug}>
                  <div className="health-card-heading">
                    <div>
                      <h2>{store.name}</h2>
                      <span>
                        {Number(store.offer_count || 0).toLocaleString('es-UY')} ofertas en catálogo
                      </span>
                    </div>
                    <SupermarketLogo store={store} />
                  </div>
                  <div className="health-card-detail">
                    <span>Último precio registrado</span>
                    <strong>{formatLocalDate(store.last_updated_at || store.last_checked_at)}</strong>
                  </div>
                </article>
              )
            })}
          </div>
        </main>
      ) : (
        <>
          <AislesBar
            ariaLabel="Pasillos"
            prefix="Pasillos:"
            allLabel="Todos los pasillos"
            allIcon={categoryIcon('')}
            categories={categories}
            selectedCategory={selectedCategory}
            onSelectCategory={setSelectedCategory}
            alwaysShowControls
          />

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
                <span className="results-badge">
                  {loading ? 'Cargando...' : `${displayedProducts.length} productos`}
                </span>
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
                  {brandOptions.map((b) => (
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

            {selectedCategory && subCategoryOptions.length > 1 && (
              <div className="sub-aisle-chips" role="group" aria-label="Zonas">
                <span className="quick-label">Zona:</span>
                <button
                  type="button"
                  className={`chip sub-aisle-chip ${selectedSubCategory === '' ? 'active' : ''}`}
                  onClick={() => setSelectedSubCategory('')}
                >
                  Todo
                  <span className="sub-aisle-count">{sortedProducts.length}</span>
                </button>
                {subCategoryOptions.map((sub) => (
                  <button
                    key={sub.label}
                    type="button"
                    className={`chip sub-aisle-chip ${selectedSubCategory === sub.label ? 'active' : ''}`}
                    onClick={() =>
                      setSelectedSubCategory(selectedSubCategory === sub.label ? '' : sub.label)
                    }
                  >
                    <span className="aisle-icon" aria-hidden="true">{categoryIcon(sub.label)}</span>
                    {sub.label}
                    <span className="sub-aisle-count">{sub.count}</span>
                  </button>
                ))}
              </div>
            )}

            {loading ? (
              <div className="empty">Ordenando los estantes de la góndola...</div>
            ) : displayedProducts.length === 0 ? (
              <div className="empty">
                No hay productos en este estante. Probá buscar <strong>aceite</strong>,{' '}
                <strong>yerba</strong> o <strong>leche</strong>.
              </div>
            ) : isOverviewMode ? (
              <div className="shelves-stack">
                {allAisleShelves.map((group) => (
                  <ShelfCarousel
                    key={group.title}
                    group={group}
                    cart={cart}
                    onAdd={addToCart}
                    onChangeQty={updateCartQty}
                    onSetAlert={setAlertProduct}
                    onShowHistory={setHistoryProduct}
                    priceAlerts={priceAlerts}
                    onViewAll={(cat) => {
                      setSelectedCategory(cat)
                      document.querySelector('.toolbar')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }}
                  />
                ))}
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
                              onSetAlert={setAlertProduct}
                              onShowHistory={setHistoryProduct}
                              trackedAlert={priceAlerts.some(
                                (alert) => String(alert.productId) === String(product.id),
                              )}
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
                <section className="saved-lists-box">
                  <div className="saved-lists-heading">
                    <div>
                      <strong>Mis listas</strong>
                      <span>Guardadas en este navegador</span>
                    </div>
                    <span aria-hidden="true">📋</span>
                  </div>
                  <div className="saved-list-save-row">
                    <input
                      type="text"
                      value={savedListName}
                      onChange={(event) => {
                        setSavedListName(event.target.value)
                        setSavedListMessage('')
                      }}
                      placeholder="Nombre de la lista"
                      aria-label="Nombre de la lista de compras"
                    />
                    <button
                      type="button"
                      className="saved-list-save-btn"
                      onClick={saveShoppingList}
                      disabled={cart.length === 0}
                    >
                      Guardar
                    </button>
                  </div>
                  {savedLists.length > 0 && (
                    <div className="saved-list-load-row">
                      <select
                        value={selectedSavedListId}
                        onChange={(event) => {
                          const list = savedLists.find((item) => item.id === event.target.value)
                          setSelectedSavedListId(event.target.value)
                          setSavedListName(list?.name || '')
                          setSavedListMessage('')
                        }}
                        aria-label="Elegir una lista guardada"
                      >
                        <option value="">Elegir lista guardada...</option>
                        {savedLists.map((list) => (
                          <option key={list.id} value={list.id}>
                            {list.name} ({list.items.length})
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="saved-list-load-btn"
                        disabled={!selectedSavedListId}
                        onClick={() => {
                          const list = savedLists.find((item) => item.id === selectedSavedListId)
                          if (list) loadShoppingList(list)
                        }}
                      >
                        Cargar
                      </button>
                      <button
                        type="button"
                        className="saved-list-delete-btn"
                        disabled={!selectedSavedListId}
                        onClick={() => deleteShoppingList(selectedSavedListId)}
                        aria-label="Eliminar lista seleccionada"
                        title="Eliminar lista"
                      >
                        ×
                      </button>
                    </div>
                  )}
                  {savedListMessage && (
                    <p className="saved-list-message" role="status">{savedListMessage}</p>
                  )}
                </section>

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
                              ? `${cartSummary.bestOne.name}: ${formatUYU(cartSummary.bestOne.total)} · ${cartSummary.bestOne.matchedItems}/${cart.length}`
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
                              ? `${formatUYU(cartSummary.bestTwo.total)} · ${cartSummary.bestTwo.covered}/${cart.length}`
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
                            Comprando en <strong>{cartSummary.bestTwo.pair.join(' + ')}</strong>,
                            hay ofertas para{' '}
                            <strong>
                              {cartSummary.bestTwo.covered}/{cart.length}
                            </strong>{' '}
                            productos.
                            {cartSummary.bestTwo.covered < cart.length ? (
                              <> Los faltantes no se incluyen en el total.</>
                            ) : cartSummary.bestOne?.matchedItems === cart.length &&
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
                              null
                            )}
                          </>
                        ) : cartStrategy === 'one' && cartSummary.bestOne ? (
                          <>
                            Comprando en{' '}
                            <strong>{cartSummary.bestOne.name}</strong> (
                            {cartSummary.bestOne.matchedItems}/{cart.length} prod.).
                            {cartSummary.bestOne.matchedItems < cart.length &&
                              ' Los faltantes no se incluyen en el total.'}
                          </>
                        ) : (
                          <>
                            Eligiendo el menor precio disponible producto por producto, sin límite
                            de súpers.
                          </>
                        )}
                      </p>
                    </div>

                    <div className="cart-list">
                      {cart.map((item) => {
                        const offers = item.offers || []
                        let chosenOffer = cartStrategy === 'split' ? offers[0] : null
                        if (cartStrategy === 'one' && cartSummary.bestOne) {
                          chosenOffer =
                            offers.find(
                              (o) => o.supermarket_slug === cartSummary.bestOne.slug,
                            ) || null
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
                                {chosenOffer ? (
                                  <>
                                    <span
                                      className="super-dot"
                                      style={{ backgroundColor: dot }}
                                    />
                                    <span>
                                      {chosenOffer.supermarket_name} ·{' '}
                                      {formatUYU(chosenOffer.price)} c/u
                                    </span>
                                  </>
                                ) : (
                                  <span className="cart-item-unavailable">
                                    No disponible en esta selección
                                  </span>
                                )}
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
                      AHORRO DISPONIBLE {formatUYU(activeCartSavings)}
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
      {alertProduct && (
        <PriceAlertModal
          product={alertProduct}
          initialTarget={
            priceAlerts.find(
              (alert) => String(alert.productId) === String(alertProduct.id),
            )?.targetPrice
          }
          onClose={() => setAlertProduct(null)}
          onSave={savePriceAlert}
        />
      )}
      {historyProduct && (
        <PriceHistoryModal
          product={historyProduct}
          onClose={() => setHistoryProduct(null)}
        />
      )}
    </>
  )
}
