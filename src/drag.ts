import type { DragEvent } from 'react'
import type { Entry } from './model'

export const dragType = 'application/x-coursefold'
export const trayDrag = 'application/x-coursefold-tray'

export function dragFiles(event: DragEvent, file: Entry, selected: string[] = []) {
  // A pin takes just the dragged file. Folders and the tray take the whole selection.
  const ids = selected.includes(file.id) ? [file.id, ...selected.filter((id) => id !== file.id)] : [file.id]
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData(dragType, JSON.stringify(ids))
  if (file.deferred) event.dataTransfer.setData(trayDrag, file.id)
}

export function draggedIds(event: DragEvent): string[] {
  try {
    const ids = JSON.parse(event.dataTransfer.getData(dragType))
    return Array.isArray(ids) && ids.every((id) => typeof id === 'string') ? ids : []
  } catch {
    return []
  }
}
