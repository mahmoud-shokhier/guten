import type { CafeData } from './types.ts'

export function sampleCafe(today: string): CafeData {
  const beans = 'mat-beans'
  const milk = 'mat-milk'
  const water = 'mat-water'
  const sugar = 'mat-sugar'
  const cocoa = 'mat-cocoa'
  const cup = 'mat-cup'

  const espresso = 'prod-espresso'
  const americano = 'prod-americano'
  const cappuccino = 'prod-cappuccino'
  const flatWhite = 'prod-flat-white'
  const latte = 'prod-latte'
  const mocha = 'prod-mocha'

  return {
    materials: [
      { id: beans, name: 'Espresso beans', unit: 'g' },
      { id: milk, name: 'Milk', unit: 'ml' },
      { id: water, name: 'Water', unit: 'ml' },
      { id: sugar, name: 'Sugar', unit: 'g' },
      { id: cocoa, name: 'Cocoa', unit: 'g' },
      { id: cup, name: 'Paper cup', unit: 'pcs' },
    ],
    products: [
      {
        id: espresso,
        name: 'Espresso',
        recipe: [
          { materialId: beans, amount: 18 },
          { materialId: cup, amount: 1 },
        ],
      },
      {
        id: americano,
        name: 'Americano',
        recipe: [
          { materialId: beans, amount: 18 },
          { materialId: water, amount: 120 },
          { materialId: cup, amount: 1 },
        ],
      },
      {
        id: cappuccino,
        name: 'Cappuccino',
        recipe: [
          { materialId: beans, amount: 18 },
          { materialId: milk, amount: 120 },
          { materialId: cup, amount: 1 },
        ],
      },
      {
        id: flatWhite,
        name: 'Flat white',
        recipe: [
          { materialId: beans, amount: 18 },
          { materialId: milk, amount: 150 },
          { materialId: cup, amount: 1 },
        ],
      },
      {
        id: latte,
        name: 'Latte',
        recipe: [
          { materialId: beans, amount: 18 },
          { materialId: milk, amount: 220 },
          { materialId: cup, amount: 1 },
        ],
      },
      {
        id: mocha,
        name: 'Mocha',
        recipe: [
          { materialId: beans, amount: 18 },
          { materialId: milk, amount: 180 },
          { materialId: cocoa, amount: 12 },
          { materialId: sugar, amount: 8 },
          { materialId: cup, amount: 1 },
        ],
      },
    ],
    days: [
      {
        date: today,
        lines: [
          { id: 'ord-espresso', productId: espresso, quantity: 25 },
          { id: 'ord-americano', productId: americano, quantity: 18 },
          { id: 'ord-cappuccino', productId: cappuccino, quantity: 22 },
          { id: 'ord-flat-white', productId: flatWhite, quantity: 15 },
          { id: 'ord-latte', productId: latte, quantity: 40 },
          { id: 'ord-mocha', productId: mocha, quantity: 10 },
        ],
      },
    ],
  }
}
