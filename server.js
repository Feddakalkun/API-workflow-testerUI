/**
 * Thin proxy server for production builds.
 * Serves the static frontend AND proxies all /api requests to ComfyUI.
 * 
 * This replaces the Vite dev proxy in production.
 * 
 * Usage:
 *   node server.js                          → defaults to ComfyUI at 127.0.0.1:8188
 *   COMFY_HOST=192.168.1.50 node server.js  → point to remote ComfyUI
 */

import express from 'express'
import { createProxyMiddleware } from 'http-proxy-middleware'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import open from 'open'

const __dirname = dirname(fileURLToPath(import.meta.url))

const PORT = process.env.PORT || 3000
const COMFY_HOST = process.env.COMFY_HOST || '127.0.0.1'
const COMFY_PORT = process.env.COMFY_PORT || '8188'
const COMFY_URL = `http://${COMFY_HOST}:${COMFY_PORT}`
const COMFY_WS = `ws://${COMFY_HOST}:${COMFY_PORT}`

const app = express()

// ── Proxy: Forward ComfyUI API requests ──
const proxyPaths = ['/upload', '/prompt', '/view', '/history', '/queue', '/interrupt']
proxyPaths.forEach(path => {
    app.use(path, createProxyMiddleware({
        target: COMFY_URL,
        changeOrigin: true,
        on: {
            proxyReq: (proxyReq) => proxyReq.setHeader('Origin', COMFY_URL)
        }
    }))
})

// ── WebSocket proxy ──
const wsProxy = createProxyMiddleware({
    target: COMFY_WS,
    ws: true,
    changeOrigin: true,
    on: {
        // Critical: rewrite Origin for WS upgrade
        proxyReqWs: (proxyReq, req, socket, options, head) => {
            proxyReq.setHeader('Origin', COMFY_URL)
        }
    }
})
app.use('/ws', wsProxy)

// ── Serve static frontend (production build) ──
app.use(express.static(join(__dirname, 'dist')))
app.get('*', (req, res) => res.sendFile(join(__dirname, 'dist', 'index.html')))

// ── Start ──
const server = app.listen(PORT, () => {
    console.log(`\n  ┌─────────────────────────────────────────┐`)
    console.log(`  │  feddakalkun.com Workflow Tester         │`)
    console.log(`  │                                           │`)
    console.log(`  │  UI:      http://localhost:${PORT}           │`)
    console.log(`  │  ComfyUI: ${COMFY_URL}        │`)
    console.log(`  └─────────────────────────────────────────┘\n`)
    open(`http://localhost:${PORT}`)
})

// Attach WebSocket upgrade handler
server.on('upgrade', wsProxy.upgrade)
