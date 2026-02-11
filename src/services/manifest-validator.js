/**
 * Manifest Validator
 *
 * Validates workflow manifest JSON before it's used by the app.
 * Returns { valid: boolean, errors: string[], warnings: string[] }
 *
 * Validation levels:
 *  - ERRORS: Will break the app (missing required fields, invalid types)
 *  - WARNINGS: Won't break but likely wrong (unreachable defaults, huge ranges)
 */

const VALID_PARAM_TYPES = ['int', 'float', 'seed', 'select', 'text', 'multiline', 'string', 'lora_select', 'prompt_template', 'timeline']
const VALID_CATEGORIES = ['video', 'image', 'audio', 'mixed']
const VALID_OUTPUT_FIELDS = ['gifs', 'images', 'audio']
const VALID_INPUT_TYPES = ['image', 'audio', 'video']

export function validateManifest(manifest) {
    const errors = []
    const warnings = []

    // ── Top-level required fields ──
    if (!manifest) {
        return { valid: false, errors: ['Manifest is null or undefined'], warnings: [] }
    }

    if (!manifest.id || typeof manifest.id !== 'string') {
        errors.push('Missing or invalid "id" (must be a non-empty string)')
    } else if (!/^[a-z0-9-]+$/.test(manifest.id)) {
        warnings.push(`"id" should use lowercase alphanumeric + hyphens, got: "${manifest.id}"`)
    }

    if (!manifest.name || typeof manifest.name !== 'string') {
        errors.push('Missing or invalid "name"')
    }

    if (manifest.version && !/^\d+\.\d+\.\d+/.test(manifest.version)) {
        warnings.push(`"version" should follow semver (x.y.z), got: "${manifest.version}"`)
    }

    if (manifest.category && !VALID_CATEGORIES.includes(manifest.category)) {
        warnings.push(`Unknown category "${manifest.category}", expected one of: ${VALID_CATEGORIES.join(', ')}`)
    }

    // ── Inputs ──
    if (!manifest.inputs || typeof manifest.inputs !== 'object') {
        errors.push('Missing "inputs" object')
    } else {
        const inputKeys = Object.keys(manifest.inputs)
        if (inputKeys.length === 0) {
            warnings.push('"inputs" is empty — workflow has no file inputs')
        }

        for (const [key, input] of Object.entries(manifest.inputs)) {
            if (!VALID_INPUT_TYPES.includes(key)) {
                warnings.push(`Input key "${key}" is non-standard (expected: ${VALID_INPUT_TYPES.join(', ')})`)
            }
            if (!input.nodeId) {
                errors.push(`Input "${key}": missing "nodeId"`)
            }
            if (!input.field) {
                errors.push(`Input "${key}": missing "field"`)
            }
            if (input.required !== true && input.required !== false) {
                warnings.push(`Input "${key}": "required" should be boolean, defaulting to true`)
            }
        }
    }

    // ── Parameters ──
    if (!Array.isArray(manifest.parameters)) {
        errors.push('"parameters" must be an array')
    } else {
        const seenIds = new Set()

        manifest.parameters.forEach((param, i) => {
            const prefix = `Parameter[${i}]${param.id ? ` "${param.id}"` : ''}`

            // Required fields
            if (!param.id || typeof param.id !== 'string') {
                errors.push(`${prefix}: missing or invalid "id"`)
            } else {
                if (seenIds.has(param.id)) {
                    errors.push(`${prefix}: duplicate id "${param.id}"`)
                }
                seenIds.add(param.id)
            }

            if (!param.label) {
                warnings.push(`${prefix}: missing "label", will show id as fallback`)
            }

            // prompt_template is UI-only, no nodeId/field needed
            if (param.type === 'prompt_template' || param.type === 'timeline') {
                // skip nodeId/field checks
            } else {
                if (!param.nodeId) {
                    errors.push(`${prefix}: missing "nodeId"`)
                }

                if (!param.field) {
                    errors.push(`${prefix}: missing "field"`)
                }
            }

            if (!param.type || !VALID_PARAM_TYPES.includes(param.type)) {
                errors.push(`${prefix}: invalid type "${param.type}", expected: ${VALID_PARAM_TYPES.join(', ')}`)
            }

            if (param.default === undefined) {
                warnings.push(`${prefix}: no default value set`)
            }

            // Type-specific validation
            if (param.type === 'select') {
                if (!Array.isArray(param.options) || param.options.length === 0) {
                    errors.push(`${prefix}: "select" type requires non-empty "options" array`)
                } else if (param.default !== undefined && !param.options.includes(param.default)) {
                    warnings.push(`${prefix}: default "${param.default}" is not in options [${param.options.join(', ')}]`)
                }
            }

            if (param.type === 'lora_select') {
                if (!Array.isArray(param.options) || param.options.length === 0) {
                    errors.push(`${prefix}: "lora_select" type requires non-empty "options" array`)
                } else {
                    for (const opt of param.options) {
                        if (!opt.value) warnings.push(`${prefix}: lora option missing "value"`)
                        if (opt.value !== 'none' && !opt.file) warnings.push(`${prefix}: lora option "${opt.value}" missing "file"`)
                    }
                }
            }

            if (param.type === 'prompt_template') {
                if (!Array.isArray(param.options) || param.options.length === 0) {
                    errors.push(`${prefix}: "prompt_template" type requires non-empty "options" array`)
                }
            }

            if (param.type === 'int' || param.type === 'float') {
                if (param.min !== undefined && param.max !== undefined && param.min > param.max) {
                    errors.push(`${prefix}: min (${param.min}) > max (${param.max})`)
                }
                if (param.default !== undefined) {
                    if (param.min !== undefined && param.default < param.min) {
                        warnings.push(`${prefix}: default (${param.default}) < min (${param.min})`)
                    }
                    if (param.max !== undefined && param.default > param.max) {
                        warnings.push(`${prefix}: default (${param.default}) > max (${param.max})`)
                    }
                }
                if (param.step !== undefined && param.step <= 0) {
                    errors.push(`${prefix}: step must be positive, got ${param.step}`)
                }
            }

            if (param.type === 'seed') {
                if (param.default !== undefined && param.default !== -1 && param.default < 0) {
                    warnings.push(`${prefix}: seed default should be -1 (random) or >= 0`)
                }
            }

            // Group validation
            if (!param.group) {
                warnings.push(`${prefix}: no "group" specified, will render ungrouped`)
            }
        })
    }

    // ── Output ──
    if (!manifest.output || typeof manifest.output !== 'object') {
        errors.push('Missing "output" object')
    } else {
        if (!manifest.output.nodeId) {
            errors.push('Output: missing "nodeId"')
        }
        if (!manifest.output.field) {
            errors.push('Output: missing "field"')
        } else if (!VALID_OUTPUT_FIELDS.includes(manifest.output.field)) {
            warnings.push(`Output: field "${manifest.output.field}" is non-standard (expected: ${VALID_OUTPUT_FIELDS.join(', ')})`)
        }
        if (!manifest.output.type) {
            warnings.push('Output: missing "type", defaulting to "video"')
        }
    }

    return {
        valid: errors.length === 0,
        errors,
        warnings,
    }
}

/**
 * Cross-validate a manifest against its actual workflow JSON.
 * Checks that referenced nodeIds actually exist in the workflow.
 */
export function validateManifestAgainstWorkflow(manifest, workflowData) {
    const warnings = []
    const nodeIds = Object.keys(workflowData)

    // Check input nodes exist
    if (manifest.inputs) {
        for (const [key, input] of Object.entries(manifest.inputs)) {
            if (!nodeIds.includes(input.nodeId)) {
                warnings.push(`Input "${key}": nodeId "${input.nodeId}" not found in workflow (available: ${nodeIds.length} nodes)`)
            } else {
                // Check field exists
                const node = workflowData[input.nodeId]
                if (node.inputs && !(input.field in node.inputs)) {
                    warnings.push(`Input "${key}": field "${input.field}" not found in node ${input.nodeId} inputs`)
                }
            }
        }
    }

    // Check parameter nodes exist
    if (manifest.parameters) {
        for (const param of manifest.parameters) {
            // prompt_template has no nodeId
            if (param.type === 'prompt_template' || param.type === 'timeline') continue

            if (!nodeIds.includes(param.nodeId)) {
                warnings.push(`Param "${param.id}": nodeId "${param.nodeId}" not found in workflow`)
            } else {
                const node = workflowData[param.nodeId]
                // Handle dotted field paths (e.g. 'lora_2.strength') — check the parent field
                const baseField = param.field?.split('.')[0]
                if (node.inputs && baseField && !(baseField in node.inputs)) {
                    warnings.push(`Param "${param.id}": field "${baseField}" not found in node ${param.nodeId} inputs`)
                }
            }
        }
    }

    // Check output node exists
    if (manifest.output?.nodeId && !nodeIds.includes(manifest.output.nodeId)) {
        warnings.push(`Output: nodeId "${manifest.output.nodeId}" not found in workflow`)
    }

    return { warnings }
}
