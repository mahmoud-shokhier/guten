export type Material = {
  id: string
  name: string
  unit: string
}

export type RecipeLine = {
  materialId: string
  amount: number
}

export type Product = {
  id: string
  name: string
  recipe: RecipeLine[]
}

export type OrderLine = {
  id: string
  productId: string
  quantity: number
}

export type DayRecord = {
  date: string
  lines: OrderLine[]
}

export type CafeData = {
  materials: Material[]
  products: Product[]
  days: DayRecord[]
}

export type Tab = 'materials' | 'products' | 'orders' | 'usage'
