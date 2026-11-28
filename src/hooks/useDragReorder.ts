import { useRef, useState, type DragEvent } from 'react'

export type DragAxis = 'horizontal' | 'vertical'

export interface DropTarget {
  id: string
  after: boolean
}

interface UseDragReorderOptions {
  axis?: DragAxis
  onReorder: (id: string, targetIndex: number) => void
}

export function useDragReorder({ axis = 'vertical', onReorder }: UseDragReorderOptions) {
  const [draggingId, setDraggingId] = useState<string | null>(null)
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null)
  const draggingIdRef = useRef<string | null>(null)
  const dropTargetRef = useRef<DropTarget | null>(null)

  function start(event: DragEvent<HTMLElement>, id: string, ignoreInteractive = false) {
    if (
      ignoreInteractive &&
      (event.target as HTMLElement).closest('button, input, select, textarea, a')
    ) {
      event.preventDefault()
      return
    }
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', id)
    draggingIdRef.current = id
    dropTargetRef.current = null
    setDraggingId(id)
    setDropTarget(null)
  }

  function over(event: DragEvent<HTMLElement>, id: string) {
    if (!draggingIdRef.current) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const bounds = event.currentTarget.getBoundingClientRect()
    const after =
      axis === 'horizontal'
        ? event.clientX > bounds.left + bounds.width / 2
        : event.clientY > bounds.top + bounds.height / 2
    const target = { id, after }
    dropTargetRef.current = target
    setDropTarget(target)
  }

  function drop(event: DragEvent<HTMLElement>, ids: string[]) {
    const dragging = draggingIdRef.current
    if (!dragging) return
    event.preventDefault()
    const target = dropTargetRef.current
    const fromIndex = ids.indexOf(dragging)
    const targetIndex = target ? ids.indexOf(target.id) : -1
    if (fromIndex >= 0 && targetIndex >= 0) {
      let finalIndex = targetIndex + (target?.after ? 1 : 0)
      if (finalIndex > fromIndex) finalIndex -= 1
      onReorder(dragging, finalIndex)
    }
    reset()
  }

  function reset() {
    draggingIdRef.current = null
    dropTargetRef.current = null
    setDraggingId(null)
    setDropTarget(null)
  }

  function itemClass(id: string) {
    return [
      'drag-reorder-item',
      draggingId === id ? 'drag-reorder-dragging' : '',
      dropTarget?.id === id ? (dropTarget.after ? 'drop-after' : 'drop-before') : '',
    ]
      .filter(Boolean)
      .join(' ')
  }

  return { draggingId, dropTarget, start, over, drop, reset, itemClass }
}
