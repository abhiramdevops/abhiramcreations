@echo off
echo Starting Public Website on port 3000...
echo.

REM Try multiple methods to start the web server
if exist "C:\Users\abhir\AppData\Local\Microsoft\WindowsApps\python.exe" (
    echo Using Python to start server...
    C:\Users\abhir\AppData\Local\Microsoft\WindowsApps\python.exe -m http.server 3000
) else if exist node_modules\.bin\http-server.cmd (
    echo Using http-server (Node.js)...
    node_modules\.bin\http-server.cmd -p 3000 -o
) else if exist node_modules\http-server\bin\http-server (
    echo Using http-server (Node.js)...
    node node_modules\http-server\bin\http-server -p 3000 -o
) else (
    echo.
    echo ERROR: Could not find a way to start the web server.
    echo.
    echo Please install http-server:
    echo   npm install http-server
    echo.
    echo Or use Python:
    echo   python -m http.server 3000
    echo.
    pause
)

