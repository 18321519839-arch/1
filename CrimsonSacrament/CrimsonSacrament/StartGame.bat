@echo off
echo Starting Crimson Sacrament Server...
echo Please do not close this window while playing.

:: 1. 切换到当前脚本所在的目录
cd /d %~dp0

:: 2. 自动打开浏览器访问游戏地址
start "" "http://localhost:8000"

:: 3. 启动 Python 服务器
python -m http.server 8000