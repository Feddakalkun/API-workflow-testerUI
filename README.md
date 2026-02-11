# Feddakalkun Workflow Tester

Professional UI for generating AI lip-synced videos using ComfyUI.
No node editor required — just upload, click, generate.

**Supported workflows:**
- **Wan 2.1 LipSync** — InfiniteTalk-based lip sync (14B model)
- **LTX-2 LipSync** — Lightricks LTX-2 with audio-reactive generation


## System Requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| OS | Windows 10 (64-bit) | Windows 11 |
| RAM | 16 GB | 32 GB |
| GPU | NVIDIA 8 GB VRAM | RTX 3060+ (12 GB) |
| Storage | 80 GB free | 100 GB free |
| Internet | Required for first run | - |

> **No prerequisites needed.** The installer downloads Python, Git, and Node.js automatically.
> CPU-only mode is supported but significantly slower.


## Quick Start

### 1. Install (one time, ~15 minutes)

Double-click **`INSTALL_COMFYUI.bat`**

This installs:
- Portable Python 3.11, Git, Node.js
- ComfyUI (official)
- 17 custom nodes for lip-sync workflows
- PyTorch with CUDA support

The installer is **resumable** — if it fails, run it again.

### 2. Launch (every time)

Double-click **`START_TESTER.bat`**

This will:
- Start ComfyUI in the background
- Wait for it to be ready
- Open the UI in your browser at `http://localhost:3000`

### 3. First generation (~30-60 minutes)

On your first video, ComfyUI auto-downloads AI models (~40-50 GB total).
Progress is shown in the ComfyUI console window. Be patient.

After the first run, each video takes about **30 seconds to generate**.


## How to Use

1. Select a workflow tab (Wan 2.1 or LTX-2)
2. Upload a **portrait image** (face photo, square works best)
3. Upload an **audio clip** (speech or singing, 3-10 seconds)
4. Adjust parameters if needed (defaults are good)
5. Click **Generate Video** (or press **G**)
6. Wait for the progress bar to complete
7. Video plays automatically when done


## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `G` | Generate video |
| `R` | Randomize seed |
| `S` | Save preset |
| `Ctrl+K` | Copy share link |
| `Space` | Play/pause preview |
| `?` | Show all shortcuts |


## Troubleshooting

**ComfyUI won't start**
- Wait 30-60 seconds after clicking START_TESTER.bat
- Check the ComfyUI console window for errors
- Make sure no other ComfyUI instance is running

**"Failed to generate" on first try**
- Models are still downloading. Check the ComfyUI console.
- Wait until all downloads finish, then try again.

**Out of VRAM**
- Close other GPU applications (games, browsers with hardware accel)
- Lower the resolution in the UI
- The Wan workflow uses block swap for VRAM management

**Missing custom node error**
- Run INSTALL_COMFYUI.bat again (it only installs what's missing)
- ComfyUI Manager can also auto-install missing nodes

**Installation fails partway through**
- Just run INSTALL_COMFYUI.bat again. It skips completed steps.
- Check `install_log.txt` for details.
- Temporarily disable antivirus if downloads are blocked.


## File Structure

```
feddakalkun-workflow-tester/
├── INSTALL_COMFYUI.bat     ← Run once to set up everything
├── START_TESTER.bat        ← Run this to launch the app
├── README.md               ← You are here
├── server.js               ← Production proxy server
├── package.json
│
├── python_embeded/         ← Created by installer
├── git_embeded/            ← Created by installer
├── node_embeded/           ← Created by installer
├── ComfyUI/                ← Created by installer
│
├── dist/                   ← Pre-built UI (ready to serve)
├── public/workflows/       ← Workflow definitions
└── src/                    ← UI source code (for development)
```


## Credits

- [ComfyUI](https://github.com/comfyanonymous/ComfyUI)
- [WanVideoWrapper](https://github.com/Kijai/ComfyUI-WanVideoWrapper) by Kijai
- [LTX-Video](https://github.com/Lightricks/ComfyUI-LTXVideo) by Lightricks
- UI by feddakalkun.com
