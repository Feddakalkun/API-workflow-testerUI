/**
 * Workflow Engine
 *
 * Responsibilities:
 *  1. Load workflow manifests + JSON from public/workflows/
 *  2. Validate manifests on load (reject broken ones, warn about suspicious ones)
 *  3. Build a ready-to-queue workflow by injecting files + parameters
 *  4. Initialize default parameter values from a manifest
 */

import { validateManifest, validateManifestAgainstWorkflow } from './manifest-validator.js'

// ── Load all available workflows ──
export async function loadWorkflowRegistry() {
    const res = await fetch('/workflows/index.json')
    if (!res.ok) throw new Error(`Failed to load workflow registry: ${res.status}`)
    const registry = await res.json()

    const results = await Promise.allSettled(
        registry.workflows.map(async (id) => {
            const [manifestRes, workflowRes] = await Promise.all([
                fetch(`/workflows/${id}/manifest.json`),
                fetch(`/workflows/${id}/workflow.json`)
            ])

            if (!manifestRes.ok) throw new Error(`Failed to load manifest for "${id}": ${manifestRes.status}`)
            if (!workflowRes.ok) throw new Error(`Failed to load workflow for "${id}": ${workflowRes.status}`)

            const manifest = await manifestRes.json()
            const workflowData = await workflowRes.json()

            // ── Validate manifest structure ──
            const validation = validateManifest(manifest)
            if (!validation.valid) {
                console.error(`❌ Workflow "${id}" has manifest errors:`, validation.errors)
                throw new Error(`Manifest validation failed: ${validation.errors.join('; ')}`)
            }
            if (validation.warnings.length > 0) {
                console.warn(`⚠ Workflow "${id}" manifest warnings:`, validation.warnings)
            }

            // ── Cross-validate against workflow JSON ──
            const crossValidation = validateManifestAgainstWorkflow(manifest, workflowData)
            if (crossValidation.warnings.length > 0) {
                console.warn(`⚠ Workflow "${id}" cross-validation warnings:`, crossValidation.warnings)
            }

            return { id, manifest, workflowData }
        })
    )

    // Separate successes from failures
    const workflows = []
    for (const result of results) {
        if (result.status === 'fulfilled') {
            workflows.push(result.value)
        } else {
            console.error('Failed to load workflow:', result.reason.message)
        }
    }

    if (workflows.length === 0) {
        throw new Error('No valid workflows found. Check public/workflows/ for errors.')
    }

    return workflows
}

// ── Get default parameter values from manifest ──
export function getDefaultParams(manifest) {
    const defaults = {}
    for (const param of manifest.parameters) {
        if (param.type === 'seed' && param.default === -1) {
            defaults[param.id] = Math.floor(Math.random() * 1e13)
        } else {
            defaults[param.id] = param.default
        }
    }
    return defaults
}

// ── Build workflow JSON ready for ComfyUI ──
export function buildWorkflow({ workflowData, manifest, files, params }) {
    const workflow = JSON.parse(JSON.stringify(workflowData))

    // Inject file inputs
    if (manifest.inputs) {
        for (const [inputType, inputConfig] of Object.entries(manifest.inputs)) {
            const filename = files[inputType]
            if (filename && workflow[inputConfig.nodeId]?.inputs) {
                workflow[inputConfig.nodeId].inputs[inputConfig.field] = filename
            }
        }
    }

    // Inject parameters
    for (const paramDef of manifest.parameters) {
        const userValue = params[paramDef.id]
        if (userValue === undefined || userValue === null) continue

        // prompt_template is resolved in the UI — skip it here
        if (paramDef.type === 'prompt_template') continue

        // lora_select: writes to Power Lora Loader's nested lora_N object
        if (paramDef.type === 'lora_select') {
            const node = workflow[paramDef.nodeId]
            if (!node?.inputs) continue
            const loraField = paramDef.field // e.g. 'lora_3'

            if (userValue === 'none') {
                // Turn off this LoRA slot
                if (node.inputs[loraField]) {
                    node.inputs[loraField].on = false
                }
            } else {
                // Find the selected option to get the filename
                const option = paramDef.options?.find(o => o.value === userValue)
                if (option?.file) {
                    node.inputs[loraField] = {
                        on: true,
                        lora: option.file,
                        strength: node.inputs[loraField]?.strength ?? 0.8
                    }
                }
            }
            continue
        }

        if (workflow[paramDef.nodeId]?.inputs) {
            let value = userValue

            if (paramDef.type === 'int' || paramDef.type === 'seed') {
                value = parseInt(value, 10)
                if (isNaN(value)) continue
            } else if (paramDef.type === 'float') {
                value = parseFloat(value)
                if (isNaN(value)) continue
            }

            // Support dotted field paths (e.g. 'lora_2.strength')
            const fieldParts = paramDef.field.split('.')
            if (fieldParts.length === 2) {
                const [parent, child] = fieldParts
                if (workflow[paramDef.nodeId].inputs[parent]) {
                    workflow[paramDef.nodeId].inputs[parent][child] = value
                }
            } else {
                workflow[paramDef.nodeId].inputs[paramDef.field] = value
            }
        }
    }

    return workflow
}

// ── Group parameters by their group field ──
export function groupParameters(parameters) {
    const groups = {}
    for (const param of parameters) {
        const group = param.group || 'other'
        if (!groups[group]) groups[group] = []
        groups[group].push(param)
    }
    return groups
}
