// Chunk-load recovery (owner-reported fault, fixed 2026-12-17).
//
// Every page of the app is a lazily loaded chunk with a hashed file
// name. A deploy REPLACES those files: a visitor whose tab was opened
// before the deploy still holds the previous build's chunk map, so
// navigating to a page (e.g. Home -> the World What Say You voting
// game) requests a chunk file that no longer exists. The server
// answers with the app shell HTML, the dynamic import fails
// ("Failed to fetch dynamically imported module"), and the root error
// boundary showed its dead-end "Something went wrong on our end"
// screen — even though nothing was wrong with the visitor's action
// and a simple reload loads the current build, whose chunk map
// matches the files the server actually has. The app shell is served
// with max-age=0 / must-revalidate, so a reload always revalidates
// and picks up the current build.
//
// Recovery: when a chunk-load failure is caught, reload the page
// ONCE so the visitor lands on the working current build. A
// sessionStorage stamp rate-limits the reload (at most one per 30s)
// so a genuinely broken build can never spin in a reload loop — in
// that case the normal error screen still shows. The stamp is
// cleared shortly after a successful boot, so a later deploy in the
// same long-lived session can recover the same way.

const STAMP_KEY = 'o2ol_chunk_reload_at'
const RELOAD_WINDOW_MS = 30_000
const CLEAR_AFTER_MS = 15_000

const CHUNK_ERROR_PATTERN =
  /failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|failed to load module script|chunkloaderror/i

export function isChunkLoadError(error) {
  if (!error) return false
  if (error.name && CHUNK_ERROR_PATTERN.test(error.name)) return true
  const message = error.message || String(error)
  return CHUNK_ERROR_PATTERN.test(message)
}

// Returns true when a recovery reload was started.
export function recoverFromChunkLoadError(error) {
  if (typeof window === 'undefined') return false
  if (!isChunkLoadError(error)) return false
  try {
    const last = Number(window.sessionStorage.getItem(STAMP_KEY) || 0)
    if (Date.now() - last < RELOAD_WINDOW_MS) return false
    window.sessionStorage.setItem(STAMP_KEY, String(Date.now()))
  } catch {
    // Storage unavailable (private mode): still attempt the one
    // reload — the boundary only reaches this for a caught chunk
    // failure, and a single reload cannot loop on its own because a
    // fresh page load does not re-trigger the failed navigation.
  }
  window.location.reload()
  return true
}

export function installChunkLoadRecovery() {
  if (typeof window === 'undefined') return
  // Vite dispatches this event when a preloaded dynamic import fails;
  // not every lazy failure reaches it, so the root error boundary
  // runs the same recovery for the ones it catches.
  window.addEventListener('vite:preloadError', (event) => {
    if (recoverFromChunkLoadError(event && event.payload)) {
      event.preventDefault()
    }
  })
  // A build that booted and stayed up is healthy: clear the stamp so
  // the NEXT deploy in this session can recover again.
  window.setTimeout(() => {
    try {
      window.sessionStorage.removeItem(STAMP_KEY)
    } catch {
      // Nothing to clear.
    }
  }, CLEAR_AFTER_MS)
}
