import { useId, useState, type FormEvent } from 'react'
import { formatAmount, parseAmount } from '../format.ts'
import { createId, deleteProduct, saveProduct } from '../model.ts'
import type { CafeData, Product, Tab } from '../types.ts'

type DraftLine = {
  key: string
  materialId: string
  amount: string
}

type ProductsPanelProps = {
  data: CafeData
  resetToken: number
  onData: (data: CafeData) => void
  onTab: (tab: Tab) => void
}

type ProductSession = {
  token: number
  creating: boolean
  selectedId: string | null
}

export function ProductsPanel({ data, resetToken, onData, onTab }: ProductsPanelProps) {
  const [session, setSession] = useState<ProductSession>(() => ({
    token: resetToken,
    creating: data.products.length === 0,
    selectedId: data.products[0]?.id ?? null,
  }))
  const [createSession, setCreateSession] = useState(0)

  let creating = session.creating
  let selectedId = session.selectedId
  let token = session.token
  if (token !== resetToken) {
    token = resetToken
    creating = data.products.length === 0
    selectedId = data.products[0]?.id ?? null
  }
  const selectedExists =
    selectedId !== null && data.products.some((product) => product.id === selectedId)
  if (!creating && !selectedExists) {
    const first = data.products[0]
    creating = first ? false : true
    selectedId = first?.id ?? null
  }
  if (
    token !== session.token ||
    creating !== session.creating ||
    selectedId !== session.selectedId
  ) {
    setSession({ token, creating, selectedId })
  }

  const selected = data.products.find((product) => product.id === selectedId) ?? null
  const editorKey = `${resetToken}:${creating ? `new-${createSession}` : (selected?.id ?? 'none')}`

  return (
    <section className="page">
      <h1>Products</h1>
      <p className="lead">A product is one serving. List how much of each material goes into it.</p>
      {data.materials.length === 0 && data.products.length === 0 ? (
        <div className="card empty">
          <p>Add materials first. A recipe is built from them.</p>
          <button type="button" className="btn btn-primary" onClick={() => onTab('materials')}>
            Go to materials
          </button>
        </div>
      ) : (
        <div className="product-layout">
          <div className="card product-list">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setSession((current) => ({ ...current, creating: true }))
                setCreateSession((count) => count + 1)
              }}
            >
              New product
            </button>
            {data.products.length === 0 && <p className="hint">No products yet.</p>}
            {data.products.map((product) => (
              <button
                key={product.id}
                type="button"
                className="product-pick"
                aria-current={!creating && product.id === selected?.id ? 'true' : undefined}
                onClick={() => {
                  setSession((current) => ({ ...current, creating: false, selectedId: product.id }))
                }}
              >
                {product.name}
                <small>{recipeSummary(product, data)}</small>
              </button>
            ))}
          </div>
          <ProductEditor
            key={editorKey}
            data={data}
            product={creating ? null : selected}
            onData={onData}
            onTab={onTab}
            onSaved={(id) => {
              setSession((current) => ({ ...current, creating: false, selectedId: id }))
            }}
            onDeleted={() => {
              const remaining = data.products.filter((product) => product.id !== selected?.id)
              const first = remaining[0]
              if (first) {
                setSession((current) => ({ ...current, creating: false, selectedId: first.id }))
              } else {
                setSession((current) => ({ ...current, creating: true, selectedId: null }))
                setCreateSession((count) => count + 1)
              }
            }}
          />
        </div>
      )}
    </section>
  )
}

function recipeSummary(product: Product, data: CafeData): string {
  if (product.recipe.length === 0) return 'No ingredients yet'
  return product.recipe
    .map((line) => {
      const material = data.materials.find((item) => item.id === line.materialId)
      if (!material) return `${formatAmount(line.amount)} unknown`
      return `${formatAmount(line.amount)} ${material.unit} ${material.name}`
    })
    .join(' · ')
}

function toDraft(product: Product | null): DraftLine[] {
  if (!product || product.recipe.length === 0) {
    return [{ key: createId(), materialId: '', amount: '' }]
  }
  return product.recipe.map((line) => ({
    key: createId(),
    materialId: line.materialId,
    amount: String(line.amount),
  }))
}

function ProductEditor({
  data,
  product,
  onData,
  onTab,
  onSaved,
  onDeleted,
}: {
  data: CafeData
  product: Product | null
  onData: (data: CafeData) => void
  onTab: (tab: Tab) => void
  onSaved: (id: string) => void
  onDeleted: () => void
}) {
  const [name, setName] = useState(product?.name ?? '')
  const [lines, setLines] = useState<DraftLine[]>(() => toDraft(product))
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const nameId = useId()
  const takenElsewhere = (key: string, materialId: string) =>
    lines.some((line) => line.key !== key && line.materialId === materialId)
  const unusedCount = data.materials.filter((material) => !lines.some((line) => line.materialId === material.id)).length

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const recipe: { materialId: string; amount: number }[] = []
    for (const line of lines) {
      const amountText = line.amount.trim()
      if (!line.materialId && !amountText) continue
      if (!line.materialId || !amountText) {
        setError('Choose a material and an amount for each ingredient.')
        return
      }
      const amount = parseAmount(amountText)
      if (amount === null) {
        setError('Enter an amount greater than zero for each ingredient.')
        return
      }
      recipe.push({ materialId: line.materialId, amount })
    }
    const result = saveProduct(data, product?.id ?? null, { name, recipe })
    if (!result.ok) {
      setError(result.error)
      return
    }
    onData(result.data)
    setName(name.trim().replace(/\s+/g, ' '))
    setLines(
      recipe.map((line) => ({
        key: createId(),
        materialId: line.materialId,
        amount: String(line.amount),
      })),
    )
    setError(null)
    setConfirming(false)
    if (result.id) onSaved(result.id)
  }

  function removeProduct() {
    if (!product) return
    const result = deleteProduct(data, product.id)
    if (!result.ok) {
      setError(result.error)
      setConfirming(false)
      return
    }
    onData(result.data)
    onDeleted()
  }

  return (
    <form className="card editor stack" onSubmit={submit}>
      <h2>{product ? 'Edit product' : 'New product'}</h2>
      {data.materials.length === 0 && (
        <p className="notice">
          Add a material before saving a recipe.{' '}
          <button type="button" className="text-btn" onClick={() => onTab('materials')}>
            Go to materials
          </button>
        </p>
      )}
      <div className="field">
        <label htmlFor={nameId}>Product name</label>
        <input
          id={nameId}
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={60}
          autoComplete="off"
          placeholder="Latte"
          required
        />
      </div>
      <div>
        <p className="field-label">Ingredients for one serving</p>
        {lines.map((line) => {
          const material = data.materials.find((item) => item.id === line.materialId)
          return (
            <div className="recipe-line" key={line.key}>
              <select
                aria-label="Ingredient"
                value={line.materialId}
                onChange={(event) =>
                  setLines((current) =>
                    current.map((item) =>
                      item.key === line.key ? { ...item, materialId: event.target.value } : item,
                    ),
                  )
                }
              >
                <option value="">Choose material</option>
                {data.materials
                  .filter((item) => item.id === line.materialId || !takenElsewhere(line.key, item.id))
                  .map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
              </select>
              <div className="amount-wrap">
                <input
                  aria-label={`Amount${material ? ` of ${material.name}` : ''}`}
                  inputMode="decimal"
                  value={line.amount}
                  placeholder="0"
                  onChange={(event) =>
                    setLines((current) =>
                      current.map((item) =>
                        item.key === line.key ? { ...item, amount: event.target.value } : item,
                      ),
                    )
                  }
                />
                <span className="unit-suffix">{material?.unit ?? ''}</span>
              </div>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() =>
                  setLines((current) => {
                    const next = current.filter((item) => item.key !== line.key)
                    return next.length > 0 ? next : [{ key: createId(), materialId: '', amount: '' }]
                  })
                }
              >
                Remove
              </button>
            </div>
          )
        })}
        <button
          type="button"
          className="btn btn-quiet"
          disabled={data.materials.length === 0 || unusedCount === 0}
          onClick={() =>
            setLines((current) => [...current, { key: createId(), materialId: '', amount: '' }])
          }
        >
          Add ingredient
        </button>
        {data.materials.length > 0 && unusedCount === 0 && (
          <p className="hint">Every material is already in this recipe.</p>
        )}
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="item-actions">
        <button type="submit" className="btn btn-primary" disabled={data.materials.length === 0}>
          {product ? 'Save product' : 'Add product'}
        </button>
        {product && !confirming && (
          <button type="button" className="btn btn-quiet" onClick={() => setConfirming(true)}>
            Delete product
          </button>
        )}
        {product && confirming && (
          <>
            <button type="button" className="btn btn-danger-fill" onClick={removeProduct}>
              Delete {product.name}
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </>
        )}
      </div>
    </form>
  )
}
