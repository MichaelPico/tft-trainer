import { useEffect, useRef, useState } from 'react'
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core'
import { components, itemByApi, itemForRecipe, sameSet, type Entity, type Item } from '../data'
import { QuizShell, QuizSummary, useQuiz } from '../quiz'
import { Icon } from '../ui'

/** Drag (or click) the two components that build the shown item. */
export function RecipeQuiz({ pool }: { pool: Entity[] }) {
  const quiz = useQuiz(pool as Item[])
  const { result, answer, index, deck } = quiz
  const current = quiz.current as Item
  const [slots, setSlots] = useState<(string | null)[]>([null, null])
  // Small drag threshold so a plain click still counts as a click.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))
  // A finished drag also fires a click on the dragged button; swallow it.
  const justDragged = useRef(false)

  useEffect(() => setSlots([null, null]), [index, deck])

  if (quiz.done) return <QuizSummary quiz={quiz} />

  const place = (i: number, apiName: string) => {
    if (result !== null) return
    const next = slots.map((s, j) => (j === i ? apiName : s))
    setSlots(next)
    if (next.every(Boolean)) {
      const picked = next as string[]
      const built = itemForRecipe(picked)
      answer(built ? [built] : [], sameSet(picked, current.composition))
    }
  }
  const placeFirstEmpty = (apiName: string) => {
    if (justDragged.current) return
    const i = slots.indexOf(null)
    if (i !== -1) place(i, apiName)
  }
  const clear = (i: number) => result === null && setSlots(slots.map((s, j) => (j === i ? null : s)))

  return (
    <QuizShell
      title="Which components build this item?"
      quiz={quiz}
      prompt={
        <div className="flex items-center gap-4">
          <Icon e={current} size="size-16" />
          <div className="text-xl font-semibold">{current.name}</div>
        </div>
      }
      answer={
        <DndContext
          sensors={sensors}
          onDragStart={() => (justDragged.current = true)}
          onDragEnd={({ active, over }) => {
            setTimeout(() => (justDragged.current = false))
            if (over) place(Number(over.id), String(active.id))
          }}
        >
          <div className="flex items-center gap-3">
            {slots.map((s, i) => (
              <Slot key={i} index={i} item={s ? itemByApi.get(s) : undefined} onClear={() => clear(i)} />
            ))}
            <span className="text-sm text-slate-400">Drag or click components · click a slot to clear</span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {components.map((c) => (
              <Component key={c.apiName} item={c} onClick={() => placeFirstEmpty(c.apiName)} />
            ))}
          </div>
        </DndContext>
      }
    />
  )
}

function Slot({ index, item, onClear }: { index: number; item?: Item; onClear: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: String(index) })
  return (
    <button
      ref={setNodeRef}
      onClick={onClear}
      className={`flex size-16 items-center justify-center rounded-lg border-2 border-dashed ${isOver ? 'border-sky-400 bg-sky-950' : 'border-slate-600'}`}
    >
      {item && <Icon e={item} size="size-14" tooltip />}
    </button>
  )
}

function Component({ item, onClick }: { item: Item; onClick: () => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.apiName })
  return (
    <button
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={onClick}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={`touch-none rounded-lg p-1 hover:bg-slate-800 ${isDragging ? 'z-10 opacity-80' : ''}`}
    >
      <Icon e={item} size="size-12" tooltip={!isDragging} />
    </button>
  )
}
