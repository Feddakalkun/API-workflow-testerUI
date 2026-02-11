@echo off
setlocal enabledelayedexpansion
title feddakalkun.com - ComfyUI Installer
color 0F

REM ============================================================================
REM  FEDDAKALKUN Workflow Tester - Lightweight ComfyUI Installer
REM  Installs ONLY what's needed for Wan LipSync + LTX-2 LipSync workflows.
REM  Downloads portable Python, Git, Node.js - no system installs needed.
REM  Usage: Double-click this file. Takes ~10-15 minutes on first run.
REM ============================================================================

set "ROOT=%~dp0"
set "ROOT=%ROOT:~0,-1%"
set "LOGFILE=%ROOT%\install_log.txt"

echo. > "%LOGFILE%"

echo.
echo  ==========================================
echo   feddakalkun.com  Workflow Tester Setup
echo  ==========================================
echo.
echo  This will install ComfyUI and everything
echo  needed for AI lip-sync video generation.
echo.

call :log "Installation started at %DATE% %TIME%"
call :log "Root: %ROOT%"

REM ============================================================================
REM  STEP 1: Portable Python 3.11.9
REM ============================================================================
set "PY_DIR=%ROOT%\python_embeded"
set "PY_EXE=%PY_DIR%\python.exe"

if exist "%PY_EXE%" (
    echo  [1/7] Python 3.11 ............... OK
) else (
    echo  [1/7] Python 3.11 ............... downloading
    call :log "Downloading Python 3.11.9 embedded"

    mkdir "%PY_DIR%" 2>nul
    set "PY_ZIP=%ROOT%\python_embed.zip"

    curl -L -o "!PY_ZIP!" "https://www.python.org/ftp/python/3.11.9/python-3.11.9-embed-amd64.zip" --progress-bar --retry 3 --retry-delay 2
    if errorlevel 1 (
        echo  [FAIL] Could not download Python. Check internet.
        call :log "ERROR: Python download failed"
        goto :error_exit
    )

    powershell -Command "Expand-Archive -Path '%ROOT%\python_embed.zip' -DestinationPath '%PY_DIR%' -Force" >nul 2>&1
    del "!PY_ZIP!" 2>nul

    REM Fix python311._pth (enable site-packages + ComfyUI path)
    set "PTH_FILE=%PY_DIR%\python311._pth"
    if exist "!PTH_FILE!" (
        powershell -Command "(Get-Content '!PTH_FILE!') -replace '#import site','import site' | Set-Content '!PTH_FILE!'; Add-Content '!PTH_FILE!' '../ComfyUI'" >nul 2>&1
    )

    REM Install pip
    curl -L -o "%ROOT%\get-pip.py" "https://bootstrap.pypa.io/get-pip.py" --silent --retry 3
    "%PY_EXE%" "%ROOT%\get-pip.py" >nul 2>&1
    del "%ROOT%\get-pip.py" 2>nul

    echo  [1/7] Python 3.11 ............... installed
    call :log "Python installed"
)

REM ============================================================================
REM  STEP 2: Portable Git (MinGit)
REM ============================================================================
set "GIT_DIR=%ROOT%\git_embeded"
set "GIT_EXE=%GIT_DIR%\cmd\git.exe"

if exist "%GIT_EXE%" (
    echo  [2/7] Git ...................... OK
) else (
    echo  [2/7] Git ...................... downloading
    call :log "Downloading MinGit"

    mkdir "%GIT_DIR%" 2>nul
    set "GIT_ZIP=%ROOT%\mingit.zip"

    curl -L -o "!GIT_ZIP!" "https://github.com/git-for-windows/git/releases/download/v2.43.0.windows.1/MinGit-2.43.0-64-bit.zip" --progress-bar --retry 3 --retry-delay 2
    if errorlevel 1 (
        echo  [FAIL] Could not download Git.
        call :log "ERROR: Git download failed"
        goto :error_exit
    )

    powershell -Command "Expand-Archive -Path '%ROOT%\mingit.zip' -DestinationPath '%GIT_DIR%' -Force" >nul 2>&1
    del "!GIT_ZIP!" 2>nul

    echo  [2/7] Git ...................... installed
    call :log "Git installed"
)

REM ============================================================================
REM  STEP 3: Portable Node.js
REM ============================================================================
set "NODE_DIR=%ROOT%\node_embeded"
set "NODE_EXE=%NODE_DIR%\node.exe"

if exist "%NODE_EXE%" (
    echo  [3/7] Node.js .................. OK
) else (
    echo  [3/7] Node.js .................. downloading
    call :log "Downloading Node.js v22"

    set "NODE_ZIP=%ROOT%\node.zip"

    curl -L -o "!NODE_ZIP!" "https://nodejs.org/dist/v22.14.0/node-v22.14.0-win-x64.zip" --progress-bar --retry 3 --retry-delay 2
    if errorlevel 1 (
        echo  [FAIL] Could not download Node.js.
        call :log "ERROR: Node.js download failed"
        goto :error_exit
    )

    powershell -Command "Expand-Archive -Path '%ROOT%\node.zip' -DestinationPath '%ROOT%' -Force" >nul 2>&1
    for /d %%D in ("%ROOT%\node-v*-win-x64") do (
        if exist "%%D" rename "%%D" "node_embeded"
    )
    del "!NODE_ZIP!" 2>nul

    echo  [3/7] Node.js .................. installed
    call :log "Node.js installed"
)

REM -- Add portable tools to PATH --
set "PATH=%GIT_DIR%\cmd;%NODE_DIR%;%PY_DIR%;%PY_DIR%\Scripts;%PATH%"

REM ============================================================================
REM  STEP 4: Clone ComfyUI
REM ============================================================================
set "COMFY_DIR=%ROOT%\ComfyUI"

if exist "%COMFY_DIR%\main.py" (
    echo  [4/7] ComfyUI core ............. OK
) else (
    echo  [4/7] ComfyUI core ............. cloning
    call :log "Cloning ComfyUI"

    "%GIT_EXE%" clone --depth 1 https://github.com/comfyanonymous/ComfyUI.git "%COMFY_DIR%" >nul 2>&1
    if errorlevel 1 (
        echo  [FAIL] Could not clone ComfyUI.
        call :log "ERROR: ComfyUI clone failed"
        goto :error_exit
    )

    echo  [4/7] ComfyUI core ............. cloned
    call :log "ComfyUI cloned"
)

REM ============================================================================
REM  STEP 5: Python Dependencies
REM ============================================================================
echo  [5/7] Python deps .............. installing
echo        (PyTorch + ComfyUI reqs, may take a few minutes)
call :log "Installing Python dependencies"

"%PY_EXE%" -m pip install --upgrade pip wheel setuptools >nul 2>&1

echo        - PyTorch (CUDA 12.1)...
"%PY_EXE%" -m pip install torch torchvision torchaudio xformers --index-url https://download.pytorch.org/whl/cu121 --extra-index-url https://pypi.org/simple 2>>"%LOGFILE%" >nul
if errorlevel 1 (
    echo        - PyTorch CUDA failed, trying CPU...
    "%PY_EXE%" -m pip install torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cpu 2>>"%LOGFILE%" >nul
)

echo        - ComfyUI requirements...
"%PY_EXE%" -m pip install -r "%COMFY_DIR%\requirements.txt" 2>>"%LOGFILE%" >nul

echo        - Workflow dependencies...
"%PY_EXE%" -m pip install numpy scipy pillow tqdm requests psutil accelerate transformers diffusers safetensors huggingface-hub imageio imageio-ffmpeg av librosa soundfile opencv-python aiohttp 2>>"%LOGFILE%" >nul

echo  [5/7] Python deps .............. done
call :log "Python dependencies installed"

REM ============================================================================
REM  STEP 6: Custom Nodes
REM ============================================================================
echo  [6/7] Custom nodes ............. installing
call :log "Installing custom nodes"

set "NODES_DIR=%COMFY_DIR%\custom_nodes"

REM Wan LipSync nodes
call :install_node "ComfyUI-WanVideoWrapper"        "https://github.com/Kijai/ComfyUI-WanVideoWrapper.git"
call :install_node "ComfyUI-VideoHelperSuite"        "https://github.com/Kosinkadink/ComfyUI-VideoHelperSuite.git"
call :install_node "ComfyUI-KJNodes"                 "https://github.com/kijai/ComfyUI-KJNodes.git"

REM LTX LipSync nodes
call :install_node "ComfyUI-LTXVideo"                "https://github.com/Lightricks/ComfyUI-LTXVideo.git"

REM Audio processing
call :install_node "ComfyUI_Fill-Nodes"              "https://github.com/filliptm/ComfyUI_Fill-Nodes.git"
call :install_node "ComfyUI-MelBandRoFormer"         "https://github.com/Isi-dev/ComfyUI-MelBandRoFormer.git"
call :install_node "audio-separation-nodes-comfyui"  "https://github.com/RiceCreekUP/audio-separation-nodes-comfyui.git"

REM Utility nodes
call :install_node "rgthree-comfy"                   "https://github.com/rgthree/rgthree-comfy.git"
call :install_node "ComfyUI-Custom-Scripts"          "https://github.com/pythongosssss/ComfyUI-Custom-Scripts.git"
call :install_node "ComfyUI_LayerStyle_Advance"      "https://github.com/chflame163/ComfyUI_LayerStyle_Advance.git"
call :install_node "ComfyUI-Easy-Use"                "https://github.com/yolain/ComfyUI-Easy-Use.git"
call :install_node "comfyui-various"                 "https://github.com/jamesWalker55/comfyui-various.git"
call :install_node "comfyui-image-selector"          "https://github.com/SLAPaper/ComfyUI-Image-Selector.git"
call :install_node "ComfyUI_Comfyroll_CustomNodes"   "https://github.com/Suzie1/ComfyUI_Comfyroll_CustomNodes.git"
call :install_node "comfy-asset-downloader"          "https://github.com/ServiceStack/comfy-asset-downloader.git"
call :install_node "ComfyUI-Manager"                 "https://github.com/ltdrdata/ComfyUI-Manager.git"

echo  [6/7] Custom nodes ............. done
call :log "Custom nodes installed"

REM ============================================================================
REM  STEP 7: Frontend
REM ============================================================================
echo  [7/7] Frontend UI .............. setting up

if exist "%ROOT%\package.json" (
    if not exist "%ROOT%\node_modules\" (
        pushd "%ROOT%"
        "%NODE_EXE%" "%NODE_DIR%\node_modules\npm\bin\npm-cli.js" install --no-audit --no-fund >nul 2>>"%LOGFILE%"
        popd
    )

    if not exist "%ROOT%\dist\" (
        pushd "%ROOT%"
        "%NODE_EXE%" "%NODE_DIR%\node_modules\npm\bin\npm-cli.js" run build >nul 2>>"%LOGFILE%"
        popd
    )
    echo  [7/7] Frontend UI .............. done
) else (
    echo  [7/7] Frontend UI .............. skipped
)

REM ============================================================================
REM  DONE
REM ============================================================================
echo.
echo  ==========================================
echo   Installation complete!
echo  ==========================================
echo.
echo  Next: double-click START_TESTER.bat
echo.
echo  Models download automatically on first
echo  generation (~30-50 GB). Be patient.
echo.
call :log "Installation completed successfully"

pause
exit /b 0

REM ============================================================================
REM  HELPERS
REM ============================================================================

:install_node
set "N_NAME=%~1"
set "N_URL=%~2"
set "N_PATH=%NODES_DIR%\%N_NAME%"

if exist "%N_PATH%\" (
    echo        %N_NAME% ... ok
    goto :eof
)

echo        %N_NAME% ... cloning
"%GIT_EXE%" clone --depth 1 "%N_URL%" "%N_PATH%" >nul 2>&1
if errorlevel 1 (
    echo        %N_NAME% ... FAILED (skipped)
    call :log "WARN: Failed to clone %N_NAME%"
    goto :eof
)

if exist "%N_PATH%\requirements.txt" (
    "%PY_EXE%" -m pip install -r "%N_PATH%\requirements.txt" --no-warn-script-location >nul 2>&1
)
if exist "%N_PATH%\install.py" (
    "%PY_EXE%" "%N_PATH%\install.py" >nul 2>&1
)

call :log "Installed %N_NAME%"
goto :eof

:log
echo [%DATE% %TIME%] %~1 >> "%LOGFILE%"
goto :eof

:error_exit
echo.
echo  Installation failed. See install_log.txt for details.
echo  Re-run this script to resume where it stopped.
echo.
pause
exit /b 1
