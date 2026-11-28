export function reorderIds(order: string[], id: string, targetIndex: number): string[] {
  const fromIndex = order.indexOf(id)
  if (fromIndex < 0 || targetIndex < 0 || targetIndex >= order.length) return order
  if (fromIndex === targetIndex) return order

  const next = [...order]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(targetIndex, 0, moved)
  return next
}

export function replaceSubsetOrder(
  order: string[],
  subsetIds: string[],
  nextSubsetIds: string[],
): string[] {
  const positions = subsetIds
    .map((subsetId) => order.indexOf(subsetId))
    .filter((position) => position >= 0)
    .sort((a, b) => a - b)
  if (positions.length !== subsetIds.length || nextSubsetIds.length !== subsetIds.length) {
    return order
  }

  const next = [...order]
  positions.forEach((position, index) => {
    next[position] = nextSubsetIds[index]
  })
  return next
}

export function reorderSubsetOrder(
  order: string[],
  subsetIds: string[],
  id: string,
  targetIndex: number,
): string[] {
  const positions = subsetIds
    .map((subsetId) => order.indexOf(subsetId))
    .filter((position) => position >= 0)
    .sort((a, b) => a - b)
  if (
    !positions.includes(order.indexOf(id)) ||
    targetIndex < 0 ||
    targetIndex >= positions.length
  ) {
    return order
  }

  const subsetItems = positions.map((position) => order[position])
  const nextItems = reorderIds(subsetItems, id, targetIndex)
  if (nextItems.every((item, index) => item === subsetItems[index])) return order

  const next = [...order]
  positions.forEach((position, index) => {
    next[position] = nextItems[index]
  })
  return next
}
