import { useId, useState, type FormEvent } from 'react'
import { joinNames } from '../format.ts'
import { deleteMaterial, isEmptyCafe, saveMaterial } from '../model.ts'
import type { CafeData, Material } from '../types.ts'

const UNIT_SUGGESTIONS = ['g', 'kg', 'ml', 'L', 'pcs']

type MaterialsPanelProps = {
  data: CafeData
  resetToken: number
  onData: (data: CafeData) => void
  onLoadSample: () => void
}

export function MaterialsPanel({ data, resetToken, onData, onLoadSample }: MaterialsPanelProps) {
  return (
    <section className="page">
      <h1>Materials</h1>
      <p className="lead">
        {isEmptyCafe(data)
          ? "Start with materials such as espresso and milk. Then set each product's ingredients, and enter the day's orders. Guten adds up what those orders used."
          : 'Each material has one unit. Recipe amounts and usage both count in that unit.'}
      </p>
      <div className="card">
        <AddMaterialForm key={resetToken} data={data} onData={onData} />
        {data.materials.length === 0 ? (
          <div className="empty">
            <p>No materials yet. Add espresso, milk, sugar, cups — anything you count.</p>
            {isEmptyCafe(data) && (
              <button type="button" className="btn btn-quiet" onClick={onLoadSample}>
                Load a sample cafe
              </button>
            )}
          </div>
        ) : (
          <ul className="plain-list">
            {data.materials.map((material) => (
              <MaterialRow
                key={`${resetToken}:${material.id}`}
                data={data}
                material={material}
                onData={onData}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

function AddMaterialForm({ data, onData }: { data: CafeData; onData: (data: CafeData) => void }) {
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('')
  const [error, setError] = useState<string | null>(null)
  const nameId = useId()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = saveMaterial(data, null, { name, unit })
    if (!result.ok) {
      setError(result.error)
      return
    }
    onData(result.data)
    setName('')
    setUnit('')
    setError(null)
  }

  return (
    <form className="stack" onSubmit={submit}>
      <div className="form-row">
        <div className="field grow">
          <label htmlFor={nameId}>Name</label>
          <input
            id={nameId}
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            autoComplete="off"
            placeholder="Espresso beans"
            required
          />
        </div>
        <UnitInput label="Unit" value={unit} onChange={setUnit} />
        <button type="submit" className="btn btn-primary">
          Add material
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </form>
  )
}

function MaterialRow({
  data,
  material,
  onData,
}: {
  data: CafeData
  material: Material
  onData: (data: CafeData) => void
}) {
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  const [name, setName] = useState(material.name)
  const [unit, setUnit] = useState(material.unit)
  const [error, setError] = useState<string | null>(null)
  const nameId = useId()
  const usedBy = data.products
    .filter((product) => product.recipe.some((line) => line.materialId === material.id))
    .map((product) => product.name)

  function startEdit() {
    setName(material.name)
    setUnit(material.unit)
    setError(null)
    setMode('edit')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const result = saveMaterial(data, material.id, { name, unit })
    if (!result.ok) {
      setError(result.error)
      return
    }
    onData(result.data)
    setMode('view')
    setError(null)
  }

  function remove() {
    const result = deleteMaterial(data, material.id)
    if (!result.ok) {
      setError(result.error)
      setMode('view')
      return
    }
    onData(result.data)
  }

  return (
    <li className="item">
      {mode === 'edit' ? (
        <form className="stack" onSubmit={submit}>
          <div className="form-row">
            <div className="field grow">
              <label htmlFor={nameId}>Name</label>
              <input
                id={nameId}
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={60}
                autoComplete="off"
                required
              />
            </div>
            <UnitInput label="Unit" value={unit} onChange={setUnit} />
            <button type="submit" className="btn btn-primary">
              Save
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setMode('view')}>
              Cancel
            </button>
          </div>
          {unit.trim() !== material.unit && (
            <p className="hint">Recipe numbers stay as they are. Changing the unit does not convert them.</p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </form>
      ) : (
        <>
          <div className="item-main">
            <p className="item-title">{material.name}</p>
            <p className="item-meta">
              {material.unit} · {usedByLabel(usedBy)}
            </p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {mode === 'delete' && (
              <div className="confirm-box">
                <p>Delete {material.name}?</p>
                <button type="button" className="btn btn-danger-fill" onClick={remove}>
                  Delete material
                </button>
                <button type="button" className="btn btn-quiet" onClick={() => setMode('view')}>
                  Cancel
                </button>
              </div>
            )}
          </div>
          {mode === 'view' && (
            <div className="item-actions">
              <button type="button" className="btn btn-quiet" onClick={startEdit}>
                Edit
              </button>
              <button
                type="button"
                className="btn btn-quiet"
                onClick={() => {
                  if (usedBy.length > 0) {
                    setError(
                      `Remove it from ${joinNames(usedBy)} before deleting.`,
                    )
                    return
                  }
                  setError(null)
                  setMode('delete')
                }}
              >
                Delete
              </button>
            </div>
          )}
        </>
      )}
    </li>
  )
}

function usedByLabel(names: string[]): string {
  if (names.length === 0) return 'Not in a recipe yet'
  if (names.length <= 3) return `In ${joinNames(names)}`
  return `In ${names.slice(0, 2).join(', ')}, and ${names.length - 2} more`
}

function UnitInput({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const listId = useId()
  const inputId = useId()
  return (
    <div className="field">
      <label htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        list={listId}
        maxLength={16}
        autoComplete="off"
        placeholder="g, ml, pcs"
        required
      />
      <datalist id={listId}>
        {UNIT_SUGGESTIONS.map((unit) => (
          <option key={unit} value={unit} />
        ))}
      </datalist>
    </div>
  )
}
