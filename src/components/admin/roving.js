/** Next index for a radiogroup key press (RTL-aware: ArrowRight goes back in RTL); null = not handled. */
export function rovingNext(key, index, count, rtl) {
  if (count <= 0) return null;
  if (key === 'Home') return 0;
  if (key === 'End') return count - 1;
  const horizontal = key === 'ArrowRight' ? (rtl ? -1 : 1) : key === 'ArrowLeft' ? (rtl ? 1 : -1) : 0;
  const step = horizontal || (key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0);
  return step ? (index + step + count) % count : null;
}

/** Handles a keydown inside a role=radiogroup: moves focus to the sibling radio and returns its index. */
export function handleRovingKey(e, index, count, onPick) {
  const rtl = typeof getComputedStyle === 'function' && getComputedStyle(e.currentTarget).direction === 'rtl';
  const next = rovingNext(e.key, index, count, rtl);
  if (next === null) return;
  e.preventDefault();
  const radios = e.currentTarget.parentElement?.querySelectorAll('[role=radio]');
  radios?.[next]?.focus?.();
  onPick?.(next);
}
