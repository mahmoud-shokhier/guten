import { isISODate, joinNames, shortDay } from './format.ts'
import type { CafeData, Material, OrderLine, Product, RecipeLine } from './types.ts'

const STORAGE_KEY = 'guten.cafe.v1'

export type Result =
  | { ok: true; data: CafeData; id: string | null }
  | { ok: false; error: string }

export function emptyCafe(): CafeData {
  return { materials: [], products: [], days: [] }
}

export function isEmptyCafe(data: CafeData): boolean {
  return data.materials.length === 0 && data.products.length === 0 && data.days.length === 0
}

export function createId(): string {
  return crypto.randomUUID()
}

export function loadCafe(): CafeData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyCafe()
    return parseCafe(JSON.parse(raw) as unknown)
  } catch {
    return emptyCafe()
  }
}

export function persistCafe(data: CafeData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

function success(data: CafeData, id: string | null): Result {
  return { ok: true, data, id }
}

function failure(error: string): Result {
  return { ok: false, error }
}

function cleanName(value: string): string {
  return value.trim().replace(/\s+/g, ' ')
}

export function saveMaterial(
  data: CafeData,
  id: string | null,
  input: { name: string; unit: string },
): Result {
  const name = cleanName(input.name)
  const unit = cleanName(input.unit)
  if (!name) return failure('Enter a material name.')
  if (name.length > 60) return failure('Use a material name under 60 characters.')
  if (!unit) return failure('Enter a unit, such as g, ml, or pcs.')
  if (unit.length > 16) return failure('Use a unit under 16 characters.')
  const duplicate = data.materials.some(
    (material) => material.id !== id && material.name.toLowerCase() === name.toLowerCase(),
  )
  if (duplicate) return failure('That material is already in the list.')
  if (id) {
    if (!data.materials.some((material) => material.id === id)) {
      return failure('That material was removed.')
    }
    return success(
      {
        ...data,
        materials: data.materials.map((material) =>
          material.id === id ? { ...material, name, unit } : material,
        ),
      },
      id,
    )
  }
  const materialId = createId()
  return success(
    { ...data, materials: [...data.materials, { id: materialId, name, unit }] },
    materialId,
  )
}

export function deleteMaterial(data: CafeData, id: string): Result {
  const usedBy = data.products.filter((product) =>
    product.recipe.some((line) => line.materialId === id),
  )
  if (usedBy.length > 0) {
    return failure(
      `Remove it from ${joinNames(usedBy.map((product) => product.name))} before deleting.`,
    )
  }
  return success(
    { ...data, materials: data.materials.filter((material) => material.id !== id) },
    null,
  )
}

export function saveProduct(
  data: CafeData,
  id: string | null,
  input: { name: string; recipe: RecipeLine[] },
): Result {
  const name = cleanName(input.name)
  if (!name) return failure('Enter a product name.')
  if (name.length > 60) return failure('Use a product name under 60 characters.')
  const duplicate = data.products.some(
    (product) => product.id !== id && product.name.toLowerCase() === name.toLowerCase(),
  )
  if (duplicate) return failure('That product is already on the menu.')
  if (input.recipe.length === 0) return failure('Add at least one ingredient.')

  const seen = new Set<string>()
  const recipe: RecipeLine[] = []
  for (const line of input.recipe) {
    const material = data.materials.find((item) => item.id === line.materialId)
    if (!material) return failure('Choose a material for each ingredient.')
    if (seen.has(line.materialId)) {
      return failure(`${material.name} is listed twice. Use one line for it.`)
    }
    if (!Number.isFinite(line.amount) || line.amount < 0.001 || line.amount > 1_000_000) {
      return failure('Enter an amount for each ingredient.')
    }
    seen.add(line.materialId)
    recipe.push({ materialId: line.materialId, amount: line.amount })
  }

  if (id) {
    if (!data.products.some((product) => product.id === id)) {
      return failure('That product was removed.')
    }
    return success(
      {
        ...data,
        products: data.products.map((product) =>
          product.id === id ? { ...product, name, recipe } : product,
        ),
      },
      id,
    )
  }

  const productId = createId()
  return success(
    { ...data, products: [...data.products, { id: productId, name, recipe }] },
    productId,
  )
}

export function deleteProduct(data: CafeData, id: string): Result {
  const dates = data.days
    .filter((day) => day.lines.some((line) => line.productId === id))
    .map((day) => day.date)
  if (dates.length > 0) {
    const when = dates.length > 3 ? `${dates.length} days` : joinNames(dates.map((date) => shortDay(date)))
    return failure(`This product is on orders for ${when}. Remove those orders first.`)
  }
  return success(
    { ...data, products: data.products.filter((product) => product.id !== id) },
    null,
  )
}

export function setOrderQuantity(
  data: CafeData,
  date: string,
  productId: string,
  quantity: number,
): CafeData {
  if (!isISODate(date)) return data
  if (!Number.isFinite(quantity)) return data
  const qty = Math.floor(quantity)
  if (qty > 1_000_000) return data

  const day = data.days.find((item) => item.date === date)
  const lines = day ? [...day.lines] : []
  const index = lines.findIndex((line) => line.productId === productId)

  if (qty < 1) {
    if (index === -1) return data
    lines.splice(index, 1)
  } else if (index === -1) {
    if (!data.products.some((product) => product.id === productId)) return data
    lines.push({ id: createId(), productId, quantity: qty })
  } else {
    const current = lines[index]
    if (!current) return data
    lines[index] = { ...current, quantity: qty }
  }

  const days = data.days.filter((item) => item.date !== date)
  if (lines.length > 0) days.push({ date, lines })
  days.sort((a, b) => a.date.localeCompare(b.date))
  return { ...data, days }
}

export function clearDay(data: CafeData, date: string): CafeData {
  return { ...data, days: data.days.filter((day) => day.date !== date) }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseCafe(value: unknown): CafeData {
  if (!isRecord(value)) return emptyCafe()
  const materials = parseMaterials(value.materials)
  const materialIds = new Set(materials.map((material) => material.id))
  return {
    materials,
    products: parseProducts(value.products, materialIds),
    days: parseDays(value.days),
  }
}

function parseMaterials(value: unknown): Material[] {
  if (!Array.isArray(value)) return []
  const seenIds = new Set<string>()
  const seenNames = new Set<string>()
  const materials: Material[] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    if (typeof item.id !== 'string' || typeof item.name !== 'string' || typeof item.unit !== 'string') {
      continue
    }
    const id = item.id.trim()
    const name = cleanName(item.name).slice(0, 60)
    const unit = cleanName(item.unit).slice(0, 16)
    if (!id || id.length > 80 || !name || !unit) continue
    if (seenIds.has(id) || seenNames.has(name.toLowerCase())) continue
    seenIds.add(id)
    seenNames.add(name.toLowerCase())
    materials.push({ id, name, unit })
  }
  return materials
}

function parseProducts(value: unknown, materialIds: Set<string>): Product[] {
  if (!Array.isArray(value)) return []
  const seenIds = new Set<string>()
  const seenNames = new Set<string>()
  const products: Product[] = []
  for (const item of value) {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string') continue
    const id = item.id.trim()
    const name = cleanName(item.name).slice(0, 60)
    if (!id || id.length > 80 || !name) continue
    if (seenIds.has(id) || seenNames.has(name.toLowerCase())) continue
    seenIds.add(id)
    seenNames.add(name.toLowerCase())
    products.push({ id, name, recipe: parseRecipe(item.recipe, materialIds) })
  }
  return products
}

function parseRecipe(value: unknown, materialIds: Set<string>): RecipeLine[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const recipe: RecipeLine[] = []
  for (const item of value) {
    if (!isRecord(item) || typeof item.materialId !== 'string' || typeof item.amount !== 'number') {
      continue
    }
    const materialId = item.materialId
    if (!materialIds.has(materialId) || seen.has(materialId)) continue
    if (!Number.isFinite(item.amount) || item.amount < 0.001 || item.amount > 1_000_000) continue
    seen.add(materialId)
    recipe.push({ materialId, amount: item.amount })
  }
  return recipe
}

function parseDays(value: unknown): CafeData['days'] {
  if (!Array.isArray(value)) return []
  const byDate = new Map<string, OrderLine[]>()
  for (const item of value) {
    if (!isRecord(item) || typeof item.date !== 'string' || !isISODate(item.date)) continue
    const lines = parseLines(item.lines)
    const merged = mergeLines([...(byDate.get(item.date) ?? []), ...lines])
    if (merged.length > 0) byDate.set(item.date, merged)
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, lines]) => ({ date, lines }))
}

function parseLines(value: unknown): OrderLine[] {
  if (!Array.isArray(value)) return []
  const lines: OrderLine[] = []
  for (const item of value) {
    if (!isRecord(item)) continue
    if (typeof item.id !== 'string' || typeof item.productId !== 'string') continue
    if (typeof item.quantity !== 'number' || !Number.isInteger(item.quantity)) continue
    if (item.quantity < 1 || item.quantity > 1_000_000) continue
    const id = item.id.trim()
    const productId = item.productId.trim()
    if (!id || !productId) continue
    lines.push({ id, productId, quantity: item.quantity })
  }
  return lines
}

function mergeLines(lines: OrderLine[]): OrderLine[] {
  const merged = new Map<string, OrderLine>()
  for (const line of lines) {
    const previous = merged.get(line.productId)
    if (!previous) {
      merged.set(line.productId, line)
      continue
    }
    merged.set(line.productId, {
      ...previous,
      quantity: Math.min(1_000_000, previous.quantity + line.quantity),
    })
  }
  return [...merged.values()]
}
