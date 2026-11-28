import type { CafeData, OrderLine } from './types.ts'

export type UsagePart = {
  productId: string
  productName: string
  quantity: number
  amount: number
}

export type MaterialUsage = {
  materialId: string
  name: string
  unit: string
  total: number
  parts: UsagePart[]
}

export type DayUsage = {
  servings: number
  materials: MaterialUsage[]
  missingRecipe: { productId: string; name: string; quantity: number }[]
  missingProduct: { productId: string; quantity: number }[]
  skippedIngredients: number
}

export function linesFor(data: CafeData, date: string): OrderLine[] {
  const day = data.days.find((item) => item.date === date)
  if (!day) return []
  const order = new Map(data.products.map((product, index) => [product.id, index]))
  return [...day.lines].sort((a, b) => {
    const aIndex = order.get(a.productId) ?? Number.MAX_SAFE_INTEGER
    const bIndex = order.get(b.productId) ?? Number.MAX_SAFE_INTEGER
    if (aIndex !== bIndex) return aIndex - bIndex
    return a.id.localeCompare(b.id)
  })
}

export function servingsOn(data: CafeData, date: string): number {
  return linesFor(data, date).reduce((sum, line) => sum + line.quantity, 0)
}

export function dayUsage(data: CafeData, date: string): DayUsage {
  const lines = linesFor(data, date)
  const missingRecipe: DayUsage['missingRecipe'] = []
  const missingProduct: DayUsage['missingProduct'] = []
  const buckets = new Map<string, MaterialUsage>()
  let skippedIngredients = 0

  for (const line of lines) {
    const product = data.products.find((item) => item.id === line.productId)
    if (!product) {
      missingProduct.push({ productId: line.productId, quantity: line.quantity })
      continue
    }
    if (product.recipe.length === 0) {
      missingRecipe.push({ productId: product.id, name: product.name, quantity: line.quantity })
      continue
    }
    for (const ingredient of product.recipe) {
      const material = data.materials.find((item) => item.id === ingredient.materialId)
      if (!material) {
        skippedIngredients += 1
        continue
      }
      const amount = ingredient.amount * line.quantity
      const part: UsagePart = {
        productId: product.id,
        productName: product.name,
        quantity: line.quantity,
        amount,
      }
      const current = buckets.get(material.id)
      if (!current) {
        buckets.set(material.id, {
          materialId: material.id,
          name: material.name,
          unit: material.unit,
          total: amount,
          parts: [part],
        })
      } else {
        current.total += amount
        current.parts.push(part)
      }
    }
  }

  const materials = data.materials.flatMap((material) => {
    const usage = buckets.get(material.id)
    return usage ? [usage] : []
  })

  return {
    servings: lines.reduce((sum, line) => sum + line.quantity, 0),
    materials,
    missingRecipe,
    missingProduct,
    skippedIngredients,
  }
}

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`
  return value
}

function csvNumber(value: number): string {
  return String(Number(value.toFixed(3)))
}

export function usageCsv(
  date: string,
  usage: DayUsage,
  productOrders: { name: string; quantity: number }[],
): string {
  const rows: string[][] = [
    ['Date', date],
    [],
    ['Material', 'Unit', 'Amount used'],
    ...usage.materials.map((material) => [material.name, material.unit, csvNumber(material.total)]),
    [],
    ['Product', 'Servings'],
    ...productOrders.map((product) => [product.name, String(product.quantity)]),
    [],
    ['Material', 'Unit', 'Product', 'Servings', 'Amount'],
  ]
  for (const material of usage.materials) {
    for (const part of material.parts) {
      rows.push([
        material.name,
        material.unit,
        part.productName,
        String(part.quantity),
        csvNumber(part.amount),
      ])
    }
  }
  const body = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
  return `\uFEFF${body}`
}
