@echo off
title 番茄钟
echo 正在启动番茄钟...
cd /d "%~dp0"
start /min "" cmd /c "npx electron ."
exit
