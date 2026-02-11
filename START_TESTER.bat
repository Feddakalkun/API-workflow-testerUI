@echo off
setlocal enabledelayedexpansion
title feddakalkun.com Workflow Tester
color 0F

set "ROOT=%~dp0"
set "ROOT=%ROOT:~0,-1%"

echo.
echo  ========================================
echo   feddakalkun.com  -  Workflow Tester
echo  ========================================
echo.

REM ── 0. Check if ComfyUI is installed ──
if not exist "%ROOT%\ComfyUI\main.py" (
    echo  [WARNING] ComfyUI is not installed!
    echo.
    echo  This is your first time running the app.
    echo  You need to install ComfyUI first.
    echo.
    echo  Run INSTALL_COMFYUI.bat to set everything up.
    echo  It takes about 10-15 minutes on first run.
    echo.
    if exist "%ROOT%\INSTALL_COMFYUI.bat" (
        set /p RUN_INSTALL="  Run the installer now? (y/n): "
        if /i "!RUN_INSTALL!"=="y" (
            call "%ROOT%\INSTALL_COMFYUI.bat"
            if errorlevel 1 (
                echo  Installation failed. Please check install_log.txt
                pause
                exit /b 1
            )
            echo.
            echo  Installation complete! Continuing to start...
            echo.
        ) else (
            echo  Please run INSTALL_COMFYUI.bat first, then try again.
            pause
            exit /b 1
        )
    ) else (
        echo  INSTALL_COMFYUI.bat not found!
        echo  Please re-download the Workflow Tester package.
        pause
        exit /b 1
    )
)

REM ── 1. Find Node.js (portable first, then system) ──
set "NODE_EXE="
set "NPM_CMD="

REM Check portable node
if exist "%ROOT%\node_embeded\node.exe" (
    set "NODE_EXE=%ROOT%\node_embeded\node.exe"
    set "NPM_CMD=%ROOT%\node_embeded\npm.cmd"
    set "PATH=%ROOT%\node_embeded;%PATH%"
    
    REM If npm.cmd doesn't exist, use the CLI directly
    if not exist "!NPM_CMD!" (
        set "NPM_CMD=%ROOT%\node_embeded\node.exe %ROOT%\node_embeded\node_modules\npm\bin\npm-cli.js"
    )
    
    echo  [OK] Portable Node.js
) else (
    REM Check system node
    where node >nul 2>&1
    if not errorlevel 1 (
        set "NODE_EXE=node"
        set "NPM_CMD=npm"
        for /f "tokens=*" %%v in ('node --version') do set NODE_VER=%%v
        echo  [OK] System Node.js !NODE_VER!
    ) else (
        echo  [ERROR] Node.js not found!
        echo.
        echo  Either:
        echo    1. Run INSTALL_COMFYUI.bat (installs portable Node.js)
        echo    2. Download Node.js from https://nodejs.org
        echo.
        pause
        exit /b 1
    )
)

REM ── 2. Find Python (portable first, for starting ComfyUI) ──
set "PY_EXE="
if exist "%ROOT%\python_embeded\python.exe" (
    set "PY_EXE=%ROOT%\python_embeded\python.exe"
    set "PATH=%ROOT%\python_embeded;%ROOT%\python_embeded\Scripts;%PATH%"
    echo  [OK] Portable Python
)

REM ── 3. Add portable Git to PATH if present ──
if exist "%ROOT%\git_embeded\cmd\git.exe" (
    set "PATH=%ROOT%\git_embeded\cmd;%PATH%"
)

REM ── 4. Install npm dependencies if needed ──
if not exist "%ROOT%\node_modules\" (
    echo.
    echo  Installing dependencies (first time only)...
    call !NPM_CMD! install --no-audit --no-fund
    if errorlevel 1 (
        echo.
        echo  [ERROR] Failed to install dependencies.
        echo  Try deleting node_modules and running again.
        pause
        exit /b 1
    )
    echo  [OK] Dependencies installed
) else (
    echo  [OK] Dependencies ready
)

REM ── 5. Start ComfyUI if not already running ──
echo.
echo  Checking ComfyUI connection...

curl -s --max-time 3 http://127.0.0.1:8188/system_stats >nul 2>&1
if errorlevel 1 (
    REM ComfyUI is not running - try to start it
    if defined PY_EXE (
        if exist "%ROOT%\ComfyUI\main.py" (
            echo  [INFO] ComfyUI is not running. Starting it now...
            echo.
            
            REM Start ComfyUI in background
            start "ComfyUI Server" cmd /c ""%PY_EXE%" "%ROOT%\ComfyUI\main.py" --listen 127.0.0.1 --lowvram"
            
            echo  Waiting for ComfyUI to start...
            set COMFY_WAIT=0
            :wait_comfy
            if !COMFY_WAIT! GEQ 60 (
                echo.
                echo  [WARNING] ComfyUI is taking a long time to start.
                echo  It may still be loading models. Continuing anyway...
                echo  If generation fails, wait and try again.
                echo.
                goto :comfy_done
            )
            timeout /t 2 /nobreak >nul
            set /a COMFY_WAIT+=2
            curl -s --max-time 2 http://127.0.0.1:8188/system_stats >nul 2>&1
            if errorlevel 1 (
                echo  ... waiting (%COMFY_WAIT%s)
                goto :wait_comfy
            )
            echo  [OK] ComfyUI is running!
            :comfy_done
        ) else (
            echo.
            echo  [WARNING] ComfyUI is NOT running at 127.0.0.1:8188
            echo.
            echo  Please start ComfyUI first:
            echo    1. Open your ComfyUI folder
            echo    2. Run: python main.py --listen 127.0.0.1
            echo    3. Wait until you see "To see the GUI go to..."
            echo    4. Then run this script again
            echo.
            set /p CONTINUE="  Continue anyway? (y/n): "
            if /i not "!CONTINUE!"=="y" exit /b 1
        )
    ) else (
        echo.
        echo  [WARNING] ComfyUI is NOT running at 127.0.0.1:8188
        echo.
        echo  Please start ComfyUI first, then run this script again.
        echo.
        set /p CONTINUE="  Continue anyway? (y/n): "
        if /i not "!CONTINUE!"=="y" exit /b 1
    )
) else (
    echo  [OK] ComfyUI is running
)

REM ── 6. Check port availability ──
set UI_PORT=3000
netstat -an | findstr ":3000.*LISTEN" >nul 2>&1
if not errorlevel 1 (
    echo  [INFO] Port 3000 is in use, trying 3001...
    set UI_PORT=3001
    netstat -an | findstr ":3001.*LISTEN" >nul 2>&1
    if not errorlevel 1 (
        echo  [INFO] Port 3001 also in use, trying 3002...
        set UI_PORT=3002
    )
)

REM ── 7. Build if dist/ doesn't exist ──
if not exist "%ROOT%\dist\" (
    echo.
    echo  Building production UI (first time only)...
    call !NPM_CMD! run build
    if errorlevel 1 (
        echo  [WARNING] Build failed. Will use dev mode instead.
        set USE_DEV=1
    ) else (
        echo  [OK] Build complete
    )
)

REM ── 8. Start the server ──
echo.
echo  ========================================
if defined USE_DEV (
    echo   Starting in DEV mode...
    echo   UI:      http://localhost:5173
    echo   ComfyUI: http://127.0.0.1:8188
    echo  ========================================
    echo.
    echo  Press Ctrl+C to stop
    echo.

    REM Open browser after a short delay
    start /b cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:5173"

    call !NPM_CMD! run dev
) else (
    echo   Starting Workflow Tester...
    echo   UI:      http://localhost:!UI_PORT!
    echo   ComfyUI: http://127.0.0.1:8188
    echo  ========================================
    echo.
    echo  Press Ctrl+C to stop
    echo.

    REM server.js opens the browser automatically via 'open' package
    set PORT=!UI_PORT!
    "!NODE_EXE!" "%ROOT%\server.js"
)

pause
