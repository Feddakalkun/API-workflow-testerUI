/**
 * Pack Installer — Install workflow packs from ZIP files.
 *
 * A "pack" is a ZIP with this structure:
 *   workflows/
 *     index.json           ← { "workflows": ["my-workflow-1", "my-workflow-2"] }
 *     my-workflow-1/
 *       manifest.json
 *       workflow.json
 *     my-workflow-2/
 *       manifest.json
 *       workflow.json
 *
 * Installation targets:
 *  - Production (server.js): POST files to a server endpoint that writes to public/
 *  - Development (no server): Store in IndexedDB and serve via service worker (future)
 *  - MVP: Store in IndexedDB, merge with fetched workflows at runtime
 *
 * This module handles: extraction, validation, conflict detection, and storage.
 */

import JSZip from 'jszip'
import { validateManifest, validateManifestAgainstWorkflow } from './manifest-validator.js'

// ── IndexedDB helpers (for client-side storage when we can't write to disk) ──
const DB_NAME = 'fk_workflows'
const DB_VERSION = 1
const STORE_NAME = 'installed_packs'

function openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION)
        req.onupgradeneeded = (e) => {
            const db = e.target.result
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                db.createObjectStore(STORE_NAME, { keyPath: 'id' })
            }
        }
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
    })
}

async function dbPut(item) {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).put(item)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
    })
}

async function dbGetAll() {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly')
        const req = tx.objectStore(STORE_NAME).getAll()
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
    })
}

async function dbDelete(id) {
    const db = await openDB()
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite')
        tx.objectStore(STORE_NAME).delete(id)
        tx.oncomplete = () => resolve()
        tx.onerror = () => reject(tx.error)
    })
}

// ── Main installer ──
export async function installWorkflowPack(zipFile) {
    const result = {
        installed: [],
        skipped: [],
        errors: [],
        warnings: [],
    }

    // 1. Extract ZIP
    let zip
    try {
        const buffer = await zipFile.arrayBuffer()
        zip = await JSZip.loadAsync(buffer)
    } catch (e) {
        result.errors.push(`Failed to open ZIP: ${e.message}`)
        return result
    }

    // 2. Find index.json (could be at root or inside a subfolder)
    let indexPath = null
    let basePath = ''

    // Try root first
    if (zip.file('workflows/index.json')) {
        indexPath = 'workflows/index.json'
        basePath = 'workflows/'
    } else if (zip.file('index.json')) {
        indexPath = 'index.json'
        basePath = ''
    } else {
        // Search for it
        zip.forEach((relativePath) => {
            if (relativePath.endsWith('index.json') && !indexPath) {
                indexPath = relativePath
                basePath = relativePath.replace('index.json', '')
            }
        })
    }

    if (!indexPath) {
        result.errors.push('No index.json found in ZIP. Expected workflows/index.json')
        return result
    }

    // 3. Parse index
    let registry
    try {
        const indexContent = await zip.file(indexPath).async('string')
        registry = JSON.parse(indexContent)
    } catch (e) {
        result.errors.push(`Invalid index.json: ${e.message}`)
        return result
    }

    if (!Array.isArray(registry.workflows) || registry.workflows.length === 0) {
        result.errors.push('index.json has no workflows listed')
        return result
    }

    // 4. Process each workflow
    for (const workflowId of registry.workflows) {
        const manifestPath = `${basePath}${workflowId}/manifest.json`
        const workflowPath = `${basePath}${workflowId}/workflow.json`

        // Check files exist
        if (!zip.file(manifestPath)) {
            result.errors.push(`${workflowId}: missing manifest.json at ${manifestPath}`)
            continue
        }
        if (!zip.file(workflowPath)) {
            result.errors.push(`${workflowId}: missing workflow.json at ${workflowPath}`)
            continue
        }

        // Parse files
        let manifest, workflowData
        try {
            manifest = JSON.parse(await zip.file(manifestPath).async('string'))
        } catch (e) {
            result.errors.push(`${workflowId}: invalid manifest.json: ${e.message}`)
            continue
        }
        try {
            workflowData = JSON.parse(await zip.file(workflowPath).async('string'))
        } catch (e) {
            result.errors.push(`${workflowId}: invalid workflow.json: ${e.message}`)
            continue
        }

        // Validate manifest
        const validation = validateManifest(manifest)
        if (!validation.valid) {
            result.errors.push(`${workflowId}: manifest validation failed: ${validation.errors.join('; ')}`)
            continue
        }
        if (validation.warnings.length > 0) {
            result.warnings.push(...validation.warnings.map(w => `${workflowId}: ${w}`))
        }

        // Cross-validate
        const crossValidation = validateManifestAgainstWorkflow(manifest, workflowData)
        if (crossValidation.warnings.length > 0) {
            result.warnings.push(...crossValidation.warnings.map(w => `${workflowId}: ${w}`))
        }

        // Check for conflicts with existing installed packs
        try {
            const existing = await dbGetAll()
            const conflict = existing.find(e => e.id === workflowId)
            if (conflict) {
                result.warnings.push(`${workflowId}: overwriting previously installed version`)
            }
        } catch (e) {
            // IndexedDB error, continue anyway
        }

        // Store in IndexedDB
        try {
            await dbPut({
                id: workflowId,
                manifest,
                workflowData,
                installedAt: Date.now(),
                source: zipFile.name || 'unknown',
            })
            result.installed.push(workflowId)
        } catch (e) {
            result.errors.push(`${workflowId}: failed to store: ${e.message}`)
        }
    }

    return result
}

// ── Load installed workflows from IndexedDB ──
export async function loadInstalledWorkflows() {
    try {
        const items = await dbGetAll()
        return items.map(item => ({
            id: item.id,
            manifest: item.manifest,
            workflowData: item.workflowData,
            source: 'installed',
            installedAt: item.installedAt,
        }))
    } catch (e) {
        console.warn('Failed to load installed workflows:', e)
        return []
    }
}

// ── Uninstall a workflow pack ──
export async function uninstallWorkflow(workflowId) {
    await dbDelete(workflowId)
}

// ── List installed workflow IDs ──
export async function listInstalledWorkflows() {
    const items = await dbGetAll()
    return items.map(i => i.id)
}
