import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Function to squash the Origin header to satisfy ComfyUI's security check
const rewriteOrigin = (proxy) => {
  proxy.on('proxyReq', (proxyReq, req, _res) => {
    proxyReq.setHeader('Origin', 'http://127.0.0.1:8188');
  });
  proxy.on('proxyReqWs', (proxyReq, req, socket, options, head) => {
    proxyReq.setHeader('Origin', 'http://127.0.0.1:8188');
  });
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    proxy: {
      '/ws': {
        target: 'ws://127.0.0.1:8188',
        ws: true,
        changeOrigin: true,
        headers: {
          'Origin': 'http://127.0.0.1:8188'
        }
      },
      '/upload': {
        target: 'http://127.0.0.1:8188',
        changeOrigin: true,
        headers: {
          'Origin': 'http://127.0.0.1:8188'
        }
      },
      '/prompt': {
        target: 'http://127.0.0.1:8188',
        changeOrigin: true,
        headers: {
          'Origin': 'http://127.0.0.1:8188'
        }
      },
      '/view': {
        target: 'http://127.0.0.1:8188',
        changeOrigin: true,
        headers: {
          'Origin': 'http://127.0.0.1:8188'
        }
      },
      '/history': {
        target: 'http://127.0.0.1:8188',
        changeOrigin: true,
        headers: {
          'Origin': 'http://127.0.0.1:8188'
        }
      },
      '/interrupt': {
        target: 'http://127.0.0.1:8188',
        changeOrigin: true,
        headers: {
          'Origin': 'http://127.0.0.1:8188'
        }
      },
      '/queue': {
        target: 'http://127.0.0.1:8188',
        changeOrigin: true,
        headers: {
          'Origin': 'http://127.0.0.1:8188'
        }
      },
      '/system_stats': {
        target: 'http://127.0.0.1:8188',
        changeOrigin: true,
        headers: {
          'Origin': 'http://127.0.0.1:8188'
        }
      }
    }
  }
})
