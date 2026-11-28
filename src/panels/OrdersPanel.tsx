import { useState, type FormEvent } from 'react'
import { amountHint, formatAmount, formatDay, parseQuantity } from '../format.ts'
import { clearDay, setOrderQuantity } from '../model.ts'
import type { CafeData, Tab } from '../types.ts'
import { dayUsage, linesFor } from '../usage.ts'

type OrdersPanelProps = {
  data: CafeData
  date: string
  resetToken: number
  onData: (data: CafeData) => void
  onTab: (tab: Tab) => void
}

export function OrdersPanel({ data, date, resetToken, onData, onTab }: OrdersPanelProps) {
  const [formToken, setFormToken] = useState(resetToken)
  const [productId, setProductId] = useState(data.products[0]?.id ?? '')
  const [quantity, setQuantity] = useState('1')
  const [error, setError] = useState<string | null>(null)
  const [confirmClear, setConfirmClear] = useState(false)

  let activeProductId = productId
  let activeQuantity = quantity
  let activeError = error
  let activeConfirmClear = confirmClear
  if (formToken !== resetToken) {
    activeProductId = data.products[0]?.id ?? ''
    activeQuantity = '1'
    activeError = null
    activeConfirmClear = false
    setFormToken(resetToken)
    setProductId(activeProductId)
    setQuantity(activeQuantity)
    setError(activeError)
    setConfirmClear(activeConfirmClear)
  }
  if (!data.products.some((product) => product.id === activeProductId)) {
    activeProductId = data.products[0]?.id ?? ''
    if (activeProductId !== productId) setProductId(activeProductId)
  }

  const lines = linesFor(data, date)
  const usage = dayUsage(data, date)

  function quantityOf(id: string): number {
    return lines.find((line) => line.productId === id)?.quantity ?? 0
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!activeProductId) {
      setError('Choose a product.')
      return
    }
    const parsed = parseQuantity(activeQuantity)
    if (parsed === null) {
      setError('Enter a whole number of servings.')
      return
    }
    const next = quantityOf(activeProductId) + parsed
    if (next > 1_000_000) {
      setError('That is more than one million servings.')
      return
    }
    onData(setOrderQuantity(data, date, activeProductId, next))
    setQuantity('1')
    setError(null)
    setConfirmClear(false)
  }

  return (
    <section className="page">
      <h1>Orders</h1>
      <p className="lead">
        {formatDay(date)}. Enter how many servings were made. Materials used update from these counts.
      </p>
      {data.products.length === 0 ? (
        <div className="card empty">
          <p>Add a product before recording orders.</p>
          <button type="button" className="btn btn-primary" onClick={() => onTab('products')}>
            Go to products
          </button>
        </div>
      ) : (
        <div className="orders-layout">
          <div className="card">
            <form className="stack" onSubmit={submit}>
              <div className="form-row">
                <div className="field grow">
                  <label htmlFor="order-product">Product</label>
                  <select
                    id="order-product"
                    value={activeProductId}
                    onChange={(event) => setProductId(event.target.value)}
                  >
                    {data.products.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="order-qty">Servings to add</label>
                  <input
                    id="order-qty"
                    inputMode="numeric"
                    value={activeQuantity}
                    onChange={(event) => setQuantity(event.target.value)}
                    required
                  />
                </div>
                <button type="submit" className="btn btn-primary">
                  Add to this day
                </button>
              </div>
              {activeError && (
                <p className="error" role="alert">
                  {activeError}
                </p>
              )}
            </form>
            <p className="field-label">Add one serving</p>
            <div className="chips">
              {data.products.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  className="chip"
                  onClick={() => {
                    const next = quantityOf(product.id) + 1
                    if (next > 1_000_000) return
                    onData(setOrderQuantity(data, date, product.id, next))
                    setConfirmClear(false)
                  }}
                >
                  {product.name}
                </button>
              ))}
            </div>
            {lines.length === 0 ? (
              <div className="empty">
                <p>Nothing recorded for this day yet.</p>
              </div>
            ) : (
              <>
                <ul className="plain-list">
                  {lines.map((line) => {
                    const product = data.products.find((item) => item.id === line.productId)
                    return (
                      <li className="item" key={`${resetToken}:${line.id}`}>
                        <div className="item-main">
                          <p className="item-title">{product?.name ?? 'Removed product'}</p>
                          <p className="item-meta">
                            {product
                              ? product.recipe.length === 0
                                ? 'No ingredients, so this will not add to usage.'
                                : recipeLine(product, data)
                              : 'This product was removed, so it is not included in materials used.'}
                          </p>
                        </div>
                        {product ? (
                          <QuantityControls
                            name={product.name}
                            value={line.quantity}
                            onChange={(quantityValue) =>
                              onData(setOrderQuantity(data, date, line.productId, quantityValue))
                            }
                          />
                        ) : (
                          <button
                            type="button"
                            className="btn btn-quiet"
                            onClick={() => onData(setOrderQuantity(data, date, line.productId, 0))}
                          >
                            Remove
                          </button>
                        )}
                      </li>
                    )
                  })}
                </ul>
                {activeConfirmClear ? (
                  <div className="confirm-box">
                    <p>Remove every order on this day?</p>
                    <button
                      type="button"
                      className="btn btn-danger-fill"
                      onClick={() => {
                        onData(clearDay(data, date))
                        setConfirmClear(false)
                      }}
                    >
                      Clear this day
                    </button>
                    <button type="button" className="btn btn-quiet" onClick={() => setConfirmClear(false)}>
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button type="button" className="btn btn-quiet" onClick={() => setConfirmClear(true)}>
                    Clear this day
                  </button>
                )}
              </>
            )}
          </div>
          <aside className="card day-total">
            <h2>Materials this day</h2>
            {usage.materials.length === 0 ? (
              <p className="hint">Add orders to see what they use.</p>
            ) : (
              <ul className="total-list">
                {usage.materials.map((material) => {
                  const hint = amountHint(material.total, material.unit)
                  return (
                    <li key={material.materialId}>
                      <span>{material.name}</span>
                      <strong>
                        {formatAmount(material.total)} {material.unit}
                        {hint ? <small> · {hint}</small> : null}
                      </strong>
                    </li>
                  )
                })}
              </ul>
            )}
            <button type="button" className="btn btn-quiet" onClick={() => onTab('usage')}>
              See the breakdown
            </button>
          </aside>
        </div>
      )}
    </section>
  )
}

function recipeLine(product: CafeData['products'][number], data: CafeData): string {
  return product.recipe
    .map((line) => {
      const material = data.materials.find((item) => item.id === line.materialId)
      if (!material) return `${formatAmount(line.amount)} unknown`
      return `${formatAmount(line.amount)} ${material.unit} ${material.name}`
    })
    .join(' · ')
}

function QuantityControls({
  name,
  value,
  onChange,
}: {
  name: string
  value: number
  onChange: (quantity: number) => void
}) {
  const [text, setText] = useState<string | null>(null)
  const shown = text ?? String(value)

  return (
    <div className="qty">
      <button
        type="button"
        className="step"
        aria-label={`Decrease ${name}`}
        disabled={value <= 1}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <input
        aria-label={`Servings of ${name}`}
        inputMode="numeric"
        value={shown}
        onFocus={(event) => {
          setText(String(value))
          event.target.select()
        }}
        onBlur={() => {
          const parsed = parseQuantity(text ?? '')
          if (parsed !== null && parsed !== value) onChange(parsed)
          setText(null)
        }}
        onChange={(event) => {
          const next = event.target.value
          if (next !== '' && !/^\d+$/.test(next)) return
          setText(next)
          const parsed = parseQuantity(next)
          if (parsed !== null && parsed !== value) onChange(parsed)
        }}
      />
      <button
        type="button"
        className="step"
        aria-label={`Increase ${name}`}
        disabled={value >= 1_000_000}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
      <button type="button" className="btn btn-quiet" onClick={() => onChange(0)}>
        Remove
      </button>
    </div>
  )
}
