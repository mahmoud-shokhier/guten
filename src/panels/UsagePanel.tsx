import { amountHint, formatAmount, formatDay, joinNames } from '../format.ts'
import type { CafeData, Tab } from '../types.ts'
import { dayUsage, linesFor, usageCsv } from '../usage.ts'

type UsagePanelProps = {
  data: CafeData
  date: string
  onTab: (tab: Tab) => void
}

export function UsagePanel({ data, date, onTab }: UsagePanelProps) {
  const usage = dayUsage(data, date)
  const lines = linesFor(data, date)
  const productOrders = lines.map((line) => {
    const product = data.products.find((item) => item.id === line.productId)
    return { name: product?.name ?? 'Removed product', quantity: line.quantity }
  })

  function download() {
    const csv = usageCsv(date, usage, productOrders)
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `guten-materials-${date}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const recipeNotice = recipeMessage(usage.missingRecipe.map((item) => item.name))
  const removedCount = usage.missingProduct.reduce((sum, item) => sum + item.quantity, 0)

  return (
    <section className="page">
      <p className="print-only">Guten · materials used · {formatDay(date)}</p>
      <div className="page-head">
        <div>
          <h1>Usage</h1>
          <p className="lead">
            {formatDay(date)}. Totals use the recipes as they are now, including edits you make later.
          </p>
        </div>
        {usage.servings > 0 && (
          <div className="page-actions no-print">
            <button type="button" className="btn btn-quiet" onClick={() => window.print()}>
              Print
            </button>
            <button type="button" className="btn btn-primary" onClick={download}>
              Download CSV
            </button>
          </div>
        )}
      </div>
      {usage.servings === 0 ? (
        <div className="card empty">
          <p>No orders for this day yet.</p>
          <button type="button" className="btn btn-primary" onClick={() => onTab('orders')}>
            Go to orders
          </button>
        </div>
      ) : (
        <>
          <p className="stat">
            {formatAmount(usage.servings)} {usage.servings === 1 ? 'serving' : 'servings'}
          </p>
          {recipeNotice && <p className="notice">{recipeNotice}</p>}
          {removedCount > 0 && (
            <p className="notice">
              {removedCount} {removedCount === 1 ? 'serving refers' : 'servings refer'} to a removed
              product and {removedCount === 1 ? 'was' : 'were'} left out.
            </p>
          )}
          {usage.skippedIngredients > 0 && (
            <p className="notice">Some ingredients point to a removed material and were skipped.</p>
          )}
          {usage.materials.length === 0 ? (
            <div className="card empty">
              <p>Nothing to add up until the ordered products have ingredients.</p>
            </div>
          ) : (
            <div className="usage-grid">
              {usage.materials.map((material) => {
                const hint = amountHint(material.total, material.unit)
                return (
                  <article className="card usage-card" key={material.materialId}>
                    <h2>{material.name}</h2>
                    <p className="usage-total">
                      {formatAmount(material.total)} <span>{material.unit}</span>
                    </p>
                    {hint && <p className="hint">{hint}</p>}
                    <ul className="part-list">
                      {material.parts.map((part) => (
                        <li key={part.productId}>
                          <span>
                            {part.productName} × {formatAmount(part.quantity)}
                          </span>
                          <span>
                            {formatAmount(part.amount)} {material.unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}
    </section>
  )
}

function recipeMessage(names: string[]): string | null {
  if (names.length === 0) return null
  if (names.length === 1) {
    return `${names[0]} has no ingredients, so its servings are not in the totals.`
  }
  return `${joinNames(names)} have no ingredients, so their servings are not in the totals.`
}
