import { useEffect, useMemo, useState } from 'react'
import { formatAmount, formatDay, isISODate, shortDay, todayISO } from './format.ts'
import { emptyCafe, isEmptyCafe, loadCafe, persistCafe } from './model.ts'
import { MaterialsPanel } from './panels/MaterialsPanel.tsx'
import { OrdersPanel } from './panels/OrdersPanel.tsx'
import { ProductsPanel } from './panels/ProductsPanel.tsx'
import { UsagePanel } from './panels/UsagePanel.tsx'
import { sampleCafe } from './sample.ts'
import type { CafeData, Tab } from './types.ts'
import { servingsOn } from './usage.ts'

const tabs: { id: Tab; label: string }[] = [
  { id: 'materials', label: 'Materials' },
  { id: 'products', label: 'Products' },
  { id: 'orders', label: 'Orders' },
  { id: 'usage', label: 'Usage' },
]

function readSession(key: string): string | null {
  try {
    return sessionStorage.getItem(key)
  } catch {
    return null
  }
}

function writeSession(key: string, value: string) {
  try {
    sessionStorage.setItem(key, value)
  } catch {
    // Session storage can be blocked. The screen still works for this visit.
  }
}

function initialTab(): Tab {
  const value = readSession('guten.tab')
  if (value === 'materials' || value === 'products' || value === 'orders' || value === 'usage') {
    return value
  }
  return 'materials'
}

function initialDate(): string {
  const value = readSession('guten.date')
  if (value && isISODate(value)) return value
  return todayISO()
}

export default function App() {
  const [data, setData] = useState<CafeData>(loadCafe)
  const [tab, setTab] = useState<Tab>(initialTab)
  const [date, setDate] = useState(initialDate)
  const [resetToken, setResetToken] = useState(0)
  const [pending, setPending] = useState<'sample' | 'clear' | null>(null)
  const [storageError, setStorageError] = useState(false)

  function updateData(next: CafeData) {
    setData(next)
    setStorageError(!persistCafe(next))
  }

  useEffect(() => {
    writeSession('guten.tab', tab)
    writeSession('guten.date', date)
    const labels: Record<Tab, string> = {
      materials: 'Materials',
      products: 'Products',
      orders: 'Orders',
      usage: 'Usage',
    }
    document.title = `${labels[tab]} · Guten`
  }, [tab, date])

  const servings = useMemo(() => servingsOn(data, date), [data, date])
  const otherDays = useMemo(
    () =>
      data.days
        .map((day) => day.date)
        .filter((day) => day !== date)
        .sort(),
    [data.days, date],
  )
  const recentDays = otherDays.slice(-4).reverse()

  function applySample() {
    const today = todayISO()
    updateData(sampleCafe(today))
    setDate(today)
    setTab('usage')
    setPending(null)
    setResetToken((token) => token + 1)
  }

  function requestSample() {
    if (isEmptyCafe(data)) {
      applySample()
      return
    }
    setPending('sample')
  }

  function clearAll() {
    updateData(emptyCafe())
    setPending(null)
    setTab('materials')
    setResetToken((token) => token + 1)
  }

  const servingsLabel =
    servings === 0
      ? 'Nothing recorded for this day'
      : `${formatAmount(servings)} ${servings === 1 ? 'serving' : 'servings'} this day`

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <Mark />
          <div>
            <strong>Guten</strong>
            <p className="brand-sub">Cafe counter</p>
          </div>
        </div>
        <nav className="nav" aria-label="Sections">
          {tabs.map((item) => {
            const count =
              item.id === 'materials'
                ? data.materials.length
                : item.id === 'products'
                  ? data.products.length
                  : item.id === 'orders'
                    ? servings
                    : 0
            return (
              <button
                key={item.id}
                type="button"
                className="nav-btn"
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => setTab(item.id)}
              >
                <span>{item.label}</span>
                {count > 0 && <span className="badge">{formatAmount(count)}</span>}
              </button>
            )
          })}
        </nav>
      </aside>
      <div className="workspace">
        <div className="content">
          <header className="topbar">
            <div className="field">
              <label htmlFor="working-day">Working day</label>
              <input
                id="working-day"
                type="date"
                value={date}
                onChange={(event) => {
                  if (isISODate(event.target.value)) setDate(event.target.value)
                }}
              />
            </div>
            <p className="servings-count" aria-live="polite">
              {servingsLabel}
            </p>
          </header>
          {servings === 0 && recentDays.length > 0 && (
            <div className="jump-days">
              <span>No servings on {formatDay(date)}. Open</span>
              {recentDays.map((day) => (
                <button key={day} type="button" className="text-btn" onClick={() => setDate(day)}>
                  {shortDay(day)}
                </button>
              ))}
              {otherDays.length > recentDays.length && (
                <span>and {otherDays.length - recentDays.length} more</span>
              )}
            </div>
          )}
          {storageError && (
            <p className="notice" role="alert">
              This browser blocked saving. Changes stay until you close the tab, then disappear.
            </p>
          )}
          {tab === 'materials' && (
            <MaterialsPanel
              data={data}
              resetToken={resetToken}
              onData={updateData}
              onLoadSample={requestSample}
            />
          )}
          {tab === 'products' && (
            <ProductsPanel data={data} resetToken={resetToken} onData={updateData} onTab={setTab} />
          )}
          {tab === 'orders' && (
            <OrdersPanel
              data={data}
              date={date}
              resetToken={resetToken}
              onData={updateData}
              onTab={setTab}
            />
          )}
          {tab === 'usage' && <UsagePanel data={data} date={date} onTab={setTab} />}
          <footer className="footer-bar">
            <p>Stored only in this browser, on this device.</p>
            {pending === 'sample' ? (
              <div className="confirm-box">
                <p>Replace your materials, products, and orders with the sample cafe?</p>
                <button type="button" className="btn btn-primary" onClick={applySample}>
                  Replace with sample
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setPending(null)}>
                  Cancel
                </button>
              </div>
            ) : pending === 'clear' ? (
              <div className="confirm-box">
                <p>Remove materials, products, and orders from this browser?</p>
                <button type="button" className="btn btn-danger-fill" onClick={clearAll}>
                  Remove everything
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setPending(null)}>
                  Cancel
                </button>
              </div>
            ) : (
              <>
                <button type="button" className="btn btn-quiet" onClick={requestSample}>
                  Load a sample cafe
                </button>
                <button
                  type="button"
                  className="btn btn-quiet"
                  onClick={() => setPending('clear')}
                  disabled={isEmptyCafe(data)}
                >
                  Clear all data
                </button>
              </>
            )}
          </footer>
        </div>
      </div>
    </div>
  )
}

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="8" fill="#c4622d" />
      <path d="M9 12.5h11v6.2a4.6 4.6 0 0 1-9.2 0V14H9v-1.5z" fill="#fffaf6" />
      <path
        d="M20 14.2h2.2a2.2 2.2 0 0 1 0 4.4H20"
        fill="none"
        stroke="#fffaf6"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}
