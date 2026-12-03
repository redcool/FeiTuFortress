@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 废土要塞 - 本地试玩服务器

where node >nul 2>nul
if errorlevel 1 (
  echo [错误] 未检测到 Node.js，请先安装 Node.js 后重试。
  pause
  exit /b 1
)

echo 正在启动《废土要塞》本地离线试玩服务并自动打开浏览器...
node tools\dev-server.mjs --open
if errorlevel 1 (
  echo.
  echo [提示] 服务器异常退出，请查看上方报错信息。
  pause
)
