import { useEffect, useCallback, useRef, useState } from 'react'

/**
 * Custom hook for TV-style keyboard navigation
 * Handles arrow keys (left, right, up, down) and Enter key
 */
export const useTVNavigation = ({
  itemsPerRow = 4,
  totalItems = 0,
  onSelect = () => {},
  enabled = true,
  initialFocus = 0,
  categoryMode = false,
}) => {
  const [focusedIndex, setFocusedIndex] = useState(initialFocus)
  const itemRefs = useRef([])

  // Register item ref
  const registerItem = useCallback((index, ref) => {
    if (ref) {
      itemRefs.current[index] = ref
    }
  }, [])

  // Focus on item
  const focusItem = useCallback((index) => {
    if (itemRefs.current[index]) {
      itemRefs.current[index].focus()
      itemRefs.current[index].scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'nearest',
      })
    }
  }, [])

  // Handle keyboard navigation
  useEffect(() => {
    if (!enabled) return

    const handleKeyDown = (e) => {
      const key = e.key

      // Prevent default scrolling behavior
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(key)) {
        e.preventDefault()
      }

      let newIndex = focusedIndex

      if (categoryMode) {
        // Linear navigation for categories
        if (key === 'ArrowLeft') {
          newIndex = Math.max(0, focusedIndex - 1)
        } else if (key === 'ArrowRight') {
          newIndex = Math.min(totalItems - 1, focusedIndex + 1)
        } else if (key === 'Enter') {
          onSelect(focusedIndex)
          return
        }
      } else {
        // Grid navigation for content
        switch (key) {
          case 'ArrowLeft':
            newIndex = focusedIndex > 0 ? focusedIndex - 1 : focusedIndex
            break
          case 'ArrowRight':
            newIndex = focusedIndex < totalItems - 1 ? focusedIndex + 1 : focusedIndex
            break
          case 'ArrowUp':
            newIndex = focusedIndex - itemsPerRow
            if (newIndex < 0) newIndex = focusedIndex
            break
          case 'ArrowDown':
            newIndex = focusedIndex + itemsPerRow
            if (newIndex >= totalItems) newIndex = focusedIndex
            break
          case 'Enter':
            onSelect(focusedIndex)
            return
          default:
            return
        }
      }

      if (newIndex !== focusedIndex && newIndex >= 0 && newIndex < totalItems) {
        setFocusedIndex(newIndex)
        focusItem(newIndex)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [focusedIndex, totalItems, itemsPerRow, onSelect, enabled, categoryMode, focusItem])

  // Focus initial item on mount
  useEffect(() => {
    if (enabled && totalItems > 0) {
      setTimeout(() => focusItem(focusedIndex), 100)
    }
  }, [enabled, totalItems, focusedIndex, focusItem])

  return {
    focusedIndex,
    setFocusedIndex,
    registerItem,
    focusItem,
  }
}
