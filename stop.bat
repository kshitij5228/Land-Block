@echo off
title LandBlock - Stop All Services
color 0C

echo ===============================================================================
echo            STOPPING LANDBLOCK SERVICES (Ports: 3000, 5000, 8545)
echo ===============================================================================
echo.

echo Freeing Port 3000 (Frontend)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :3000 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1

echo Freeing Port 5000 (Backend)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5000 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1

echo Freeing Port 8545 (Hardhat Node)...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8545 ^| findstr LISTENING') do taskkill /F /PID %%a >nul 2>&1

echo Closing LandBlock Service Windows...
taskkill /FI "WINDOWTITLE eq LandBlock - Local Node*" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq LandBlock - Backend API*" /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq LandBlock - Frontend DApp*" /F >nul 2>&1

echo.
echo ===============================================================================
echo                   ALL LANDBLOCK SERVICES STOPPED CLEANLY!
echo ===============================================================================
echo.
pause
