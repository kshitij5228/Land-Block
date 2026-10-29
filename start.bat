@echo off
title LandBlock - Decentralized Blockchain Land Registry
color 0B

echo ===============================================================================
echo.
echo    #       #######  #     # ######  ######  #       #######  #####  #    #
echo    #       #     #  ##    # #     # #     # #       #     # #     # #   #
echo    #       #     #  # #   # #     # #     # #       #     # #       #  #
echo    #       #######  #  #  # #     # ######  #       #     # #       ###
echo    #       #     #  #   # # #     # #     # #       #     # #       #  #
echo    #       #     #  #    ## #     # #     # #       #     # #     # #   #
echo    ####### #     #  #     # ######  ######  ####### #######  #####  #    #
echo.
echo           BLOCKCHAIN LAND REGISTRY & TOKENIZED DEEDS SYSTEM
echo ===============================================================================
echo.

cd /d "%~dp0"

echo [Pre-Check] Ensuring ports 3000, 5000, and 8545 are clear...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5000 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8545 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1

echo.
echo [1/4] Starting Local Hardhat Blockchain Node (Port 8545)...
start "LandBlock - Local Blockchain Node (8545)" cmd /k "title LandBlock - Local Node (8545) && npx hardhat node"

echo Waiting 5 seconds for local node to initialize...
timeout /t 5 /nobreak >nul

echo.
echo [2/4] Deploying Smart Contracts to Local Node...
call npx hardhat run scripts/deploy.js --network localhost
call node scripts/exportFrontendConfig.js

echo.
echo [3/4] Starting Express Backend API (Port 5000)...
start "LandBlock - Backend API (5000)" cmd /k "title LandBlock - Backend API (5000) && cd backend && npm start"

echo Waiting 2 seconds for backend to start...
timeout /t 2 /nobreak >nul

echo.
echo [4/4] Starting React Frontend DApp (Port 3000)...
start "LandBlock - Frontend Web3 DApp (3000)" cmd /k "title LandBlock - Frontend DApp (3000) && cd frontend && npm run dev"

echo Waiting 3 seconds for Vite server...
timeout /t 3 /nobreak >nul

echo.
echo Opening LandBlock DApp in your default browser...
start http://localhost:3000

echo.
echo ===============================================================================
echo                         ALL SYSTEMS ARE ONLINE!
echo ===============================================================================
echo   * Frontend DApp:      http://localhost:3000
echo   * Backend API:        http://localhost:5000/api/health
echo   * Blockchain RPC:     http://127.0.0.1:8545
echo   * Smart Contracts:    Deployed & Synchronized
echo.
echo   Press any key if you want to close this launcher window (services keep running).
echo ===============================================================================
pause >nul
