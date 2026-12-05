export const UI_MODE_STORAGE_KEY = 'huaxi-ui-mode'

export type UiMode = 'desktop' | 'mobile'

export interface UiModeDetectOptions {
  search?: string
  saved?: string | null
  coarsePointer?: boolean
  maxTouchPoints?: number
  viewportWidth?: number
}

/** Resolve whether desktop or mobile UI should be active. */
export function resolveUiMode(opts: UiModeDetectOptions = {}): UiMode {
  if (opts.search) {
    try {
      const params = new URLSearchParams(opts.search)
      const forced = params.get('ui')
      if (forced === 'mobile' || forced === 'desktop') return forced
    } catch {
      /* Ignore malformed query strings. */
    }
  }
  if (opts.saved === 'mobile' || opts.saved === 'desktop') {
    return opts.saved
  }
  const width = opts.viewportWidth ?? 1280
  if (opts.coarsePointer === true) return 'mobile'
  if ((opts.maxTouchPoints ?? 0) > 0 && width <= 920) return 'mobile'
  if (width <= 760) return 'mobile'
  return 'desktop'
}

export interface JoystickVector {
  x: number
  y: number
  magnitude: number
  clampedDx: number
  clampedDy: number
}

/** Normalize raw pointer delta into [-1, 1] movement axes (y > 0 means forward / up). */
export function normalizeJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  deadzone = 0.12,
): JoystickVector {
  const r = Math.max(1, maxRadius)
  const dist = Math.hypot(dx, dy)
  if (dist === 0) {
    return { x: 0, y: 0, magnitude: 0, clampedDx: 0, clampedDy: 0 }
  }
  const clampedDist = Math.min(r, dist)
  const ux = dx / dist
  const uy = dy / dist
  const clampedDx = ux * clampedDist
  const clampedDy = uy * clampedDist
  const rawMag = clampedDist / r
  if (rawMag < deadzone) {
    return { x: 0, y: 0, magnitude: 0, clampedDx, clampedDy }
  }
  const scaled = Math.min(1, (rawMag - deadzone) / Math.max(0.01, 1 - deadzone))
  return {
    x: ux * scaled + 0,
    y: -uy * scaled + 0,
    magnitude: scaled,
    clampedDx: clampedDx + 0,
    clampedDy: clampedDy + 0,
  }
}

export interface VirtualJoystickHandle {
  reset: () => void
  dispose: () => void
}

/** Multi-touch safe virtual thumbstick controller that tracks only its own pointerId. */
export function attachVirtualJoystick(
  baseEl: HTMLElement,
  knobEl: HTMLElement,
  onChange: (x: number, y: number) => void,
): VirtualJoystickHandle {
  let activePointerId: number | null = null
  const controller = new AbortController()
  const listen = { signal: controller.signal }

  const updateFromClient = (clientX: number, clientY: number) => {
    const rect = baseEl.getBoundingClientRect()
    const cx = rect.left + rect.width * 0.5
    const cy = rect.top + rect.height * 0.5
    const maxRadius = Math.max(24, Math.min(rect.width, rect.height) * 0.38)
    const vec = normalizeJoystickVector(clientX - cx, clientY - cy, maxRadius)
    knobEl.style.transform = `translate(${vec.clampedDx.toFixed(1)}px, ${vec.clampedDy.toFixed(1)}px)`
    onChange(vec.x, vec.y)
  }

  const reset = () => {
    activePointerId = null
    baseEl.classList.remove('active')
    knobEl.style.transform = 'translate(0px, 0px)'
    onChange(0, 0)
  }

  baseEl.addEventListener(
    'pointerdown',
    event => {
      if (activePointerId !== null) return
      event.preventDefault()
      event.stopPropagation()
      activePointerId = event.pointerId
      baseEl.classList.add('active')
      try {
        baseEl.setPointerCapture(event.pointerId)
      } catch {
        /* Fallback when pointer capture is unavailable. */
      }
      updateFromClient(event.clientX, event.clientY)
    },
    listen,
  )

  baseEl.addEventListener(
    'pointermove',
    event => {
      if (event.pointerId !== activePointerId) return
      event.preventDefault()
      event.stopPropagation()
      updateFromClient(event.clientX, event.clientY)
    },
    listen,
  )

  const handleRelease = (event: PointerEvent) => {
    if (event.pointerId !== activePointerId) return
    event.preventDefault()
    event.stopPropagation()
    try {
      if (baseEl.hasPointerCapture(event.pointerId)) {
        baseEl.releasePointerCapture(event.pointerId)
      }
    } catch {
      /* Ignore release errors. */
    }
    reset()
  }

  baseEl.addEventListener('pointerup', handleRelease, listen)
  baseEl.addEventListener('pointercancel', handleRelease, listen)
  window.addEventListener('blur', reset, listen)
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) reset()
    },
    listen,
  )

  return {
    reset,
    dispose() {
      reset()
      controller.abort()
    },
  }
}
