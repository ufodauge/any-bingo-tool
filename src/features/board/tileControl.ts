const stopPropagation = (e: { stopPropagation: () => void }): void => e.stopPropagation();

export const keepsTileGestureOut = {
  onClick: stopPropagation,
  onPointerDown: stopPropagation,
  onPointerEnter: stopPropagation,
  onPointerUp: stopPropagation,
} as const;

export const keepsPopoverGestureOut = {
  onClick: stopPropagation,
  onPointerDown: stopPropagation,
  onPointerUp: stopPropagation,
} as const;
