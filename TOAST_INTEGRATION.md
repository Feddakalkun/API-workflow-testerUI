# Toast Integration Map

## Where to add toast calls across the codebase

This document maps every user-visible event to a toast notification.
The `useToast()` hook is available to any component inside `<ToastProvider>`.

---

### `useComfyUI.js` — Connection & Generation Events

```javascript
// In the generate() method:

// Phase 1: Upload
setStatus(STATUS.UPLOADING)
const loadingId = toast.loading('Uploading files...')

// After upload completes:
toast.dismiss(loadingId)

// Phase 2: Queue
setStatus(STATUS.QUEUING)
toast.info('Queuing generation...')

// Phase 3: Generating (WS handler)
// In 'executed' case:
toast.success('Video generated successfully!')

// In 'execution_error' case:
toast.error(`Generation failed: ${errMsg}`)

// In 'execution_interrupted' case:
toast.info('Generation interrupted')

// Connection events (WS):
// onopen:
toast.success('Connected to ComfyUI')

// onclose (when generating):
toast.error('Lost connection to ComfyUI during generation')
```

**Implementation note**: `useComfyUI` is a hook, not a component, so it can't
directly call `useToast()`. Instead, accept an optional `onEvent` callback:

```javascript
// useComfyUI.js
export function useComfyUI({ comfyUrl, onEvent } = {}) {
  // ...
  // Instead of direct toast calls:
  onEvent?.({ type: 'upload_start' })
  onEvent?.({ type: 'generation_complete', url: outputUrl })
  onEvent?.({ type: 'error', message: errMsg })
}

// App.jsx - wire events to toasts:
const toast = useToast()
const comfy = useComfyUI({
  comfyUrl,
  onEvent: (event) => {
    switch (event.type) {
      case 'upload_start': toast.loading('Uploading...'); break
      case 'generation_complete': toast.success('Done!'); break
      case 'error': toast.error(event.message); break
    }
  }
})
```

---

### `workflow-engine.js` — Loading & Validation

```javascript
// In loadWorkflowRegistry():
// On validation failure:
toast.error(`Workflow "${id}" has errors and was skipped`)

// On successful load:
toast.info(`Loaded ${workflows.length} workflows`)

// On zero workflows:
toast.error('No valid workflows found!')
```

**Implementation**: These are service functions, not hooks. Pass toast as a
parameter, or return results and let App.jsx toast:

```javascript
// App.jsx
const workflows = await loadWorkflowRegistry()
toast.success(`Loaded ${workflows.length} workflows`)
// loadWorkflowRegistry logs errors to console; App.jsx toasts the count
```

---

### `pack-installer.js` — Pack Installation

```javascript
// In App.jsx after calling installWorkflowPack():
const result = await installWorkflowPack(zipFile)

if (result.installed.length > 0) {
  toast.success(`Installed ${result.installed.length} workflow(s): ${result.installed.join(', ')}`)
}

if (result.errors.length > 0) {
  toast.error(`${result.errors.length} error(s): ${result.errors[0]}`)
}

if (result.warnings.length > 0) {
  toast.info(`${result.warnings.length} warning(s) — check console`)
}
```

---

### `usePresets.js` — Preset Management

```javascript
// In App.jsx (not in the hook itself):
await presets.savePreset(name, params, thumbnailUrl)
toast.success(`Preset "${name}" saved`)

presets.deletePreset(id)
toast.info('Preset deleted')

const importResult = presets.importPreset(json)
if (importResult.success) {
  toast.success(`Imported ${importResult.imported} preset(s)`)
} else {
  toast.error(importResult.error)
}
```

---

### `useURLState.js` — Share Link

```javascript
// In App.jsx:
const copied = await urlState.copyShareURL()
if (copied) toast.success('Share link copied to clipboard!')
```

---

## Architecture Decision: Hooks Don't Toast

Toasts are a **UI concern**. Hooks and services should return results/events
and let the UI layer (App.jsx or components) decide what to show.

This keeps hooks testable (no UI dependencies) and gives the UI full control
over notification wording, timing, and deduplication.
