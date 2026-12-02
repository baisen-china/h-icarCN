@echo off
REM 发布井盖龙虎榜 H5 到 GitHub Pages（docs/ 目录）
REM 步骤：
REM   1) 在 HBuilderX 中：发行 → 网站-H5（SSR 发行也行，取 client 子目录）
REM      构建产物位于 unpackage\dist\build\web\client
REM   2) 双击本脚本（或在项目根目录运行 publish-h5.bat），会把产物复制到 docs\
REM      同时把审核后台 admin-web\ 复制到 docs\admin\（上线后为 https://h-icar.cn/admin/）
REM   3) git add docs 并提交推送，GitHub Pages（源：main 分支 /docs）即生效

set "SRC=unpackage\dist\build\web\client"
REM 兼容两种发行结构：SSR 发行取 client 子目录，普通发行直接在 web\ 下
if not exist "%SRC%" set "SRC=unpackage\dist\build\web"
set "ADMIN_SRC=admin-web"
set "DST=docs"

if not exist "%SRC%" (
  echo [错误] 未找到构建产物：%SRC%
  echo 请先在 HBuilderX 中「发行 → 网站-H5」。
  pause
  exit /b 1
)

if not exist "%DST%" mkdir "%DST%"

REM 清理旧的 H5 资源（保留 admin、CNAME、.nojekyll），避免残留过期哈希文件
if exist "%DST%\assets" rmdir /S /Q "%DST%\assets"
if exist "%DST%\static" rmdir /S /Q "%DST%\static"

echo 正在复制 %SRC% → %DST% ...
xcopy /E /Y /I "%SRC%\*" "%DST%" >nul

echo 正在复制审核后台 %ADMIN_SRC% → %DST%\admin ...
if not exist "%DST%\admin" mkdir "%DST%\admin"
xcopy /E /Y /I "%ADMIN_SRC%\*" "%DST%\admin" >nul

echo 正在复制 3D 地球页面 deploy → %DST%\earth ...
if exist "%DST%\earth" rmdir /S /Q "%DST%\earth"
if not exist "%DST%\earth" mkdir "%DST%\earth"
xcopy /E /Y /I "deploy\*" "%DST%\earth" >nul
REM 这几个页面单独发布到根路径，不重复放进 earth 子目录
if exist "%DST%\earth\game" rmdir /S /Q "%DST%\earth\game"
if exist "%DST%\earth\plates" rmdir /S /Q "%DST%\earth\plates"
if exist "%DST%\earth\calendar" rmdir /S /Q "%DST%\earth\calendar"
if exist "%DST%\earth\solar" rmdir /S /Q "%DST%\earth\solar"
if exist "%DST%\earth\jxc" rmdir /S /Q "%DST%\earth\jxc"
if exist "%DST%\earth\download" rmdir /S /Q "%DST%\earth\download"

echo 正在复制车牌查询页 deploy\plates → %DST%\plates ...
if exist "%DST%\plates" rmdir /S /Q "%DST%\plates"
if not exist "%DST%\plates" mkdir "%DST%\plates"
xcopy /E /Y /I "deploy\plates\*" "%DST%\plates" >nul

echo 正在复制码头枪战游戏 deploy\game → %DST%\game ...
if exist "%DST%\game" rmdir /S /Q "%DST%\game"
if not exist "%DST%\game" mkdir "%DST%\game"
xcopy /E /Y /I "deploy\game\*" "%DST%\game" >nul

echo 正在复制中华万年历 deploy\calendar → %DST%\calendar ...
if exist "%DST%\calendar" rmdir /S /Q "%DST%\calendar"
if not exist "%DST%\calendar" mkdir "%DST%\calendar"
xcopy /E /Y /I "deploy\calendar\*" "%DST%\calendar" >nul

echo 正在复制二十四节气 deploy\solar → %DST%\solar ...
if exist "%DST%\solar" rmdir /S /Q "%DST%\solar"
if not exist "%DST%\solar" mkdir "%DST%\solar"
xcopy /E /Y /I "deploy\solar\*" "%DST%\solar" >nul

echo 正在复制进销存落地页 deploy\jxc → %DST%\jxc ...
if exist "%DST%\jxc" rmdir /S /Q "%DST%\jxc"
if not exist "%DST%\jxc" mkdir "%DST%\jxc"
xcopy /E /Y /I "deploy\jxc\*" "%DST%\jxc" >nul
echo 正在复制进销存安装包 → %DST%\download ...
if not exist "%DST%\download" mkdir "%DST%\download"
copy /Y "C:\c\中国人的进销存系统.zip" "%DST%\download\jxc-system.zip" >nul

echo 正在复制友情链接增强脚本 → %DST%\friend-links.js ...
copy /Y "deploy\site\friend-links.js" "%DST%\friend-links.js" >nul
echo 正在复制首页增强脚本 → %DST%\home-enhance.js ...
copy /Y "deploy\site\home-enhance.js" "%DST%\home-enhance.js" >nul
REM 注入脚本引用（若 index.html 尚未包含）
findstr /C:"friend-links.js" "%DST%\index.html" >nul
if errorlevel 1 powershell -NoProfile -Command "$p='%DST%\index.html'; $c=Get-Content $p -Raw -Encoding UTF8; $c=$c.Replace('</body>','<script src=\"/friend-links.js\"></script>' + [Environment]::NewLine + '</body>'); Set-Content $p $c -Encoding UTF8 -NoNewline"
findstr /C:"home-enhance.js" "%DST%\index.html" >nul
if errorlevel 1 powershell -NoProfile -Command "$p='%DST%\index.html'; $c=Get-Content $p -Raw -Encoding UTF8; $c=$c.Replace('</body>','<script src=\"/home-enhance.js\"></script>' + [Environment]::NewLine + '</body>'); Set-Content $p $c -Encoding UTF8 -NoNewline"

echo h-icar.cn> "%DST%\CNAME"
echo. > "%DST%\.nojekyll"

echo.
echo [完成] 已发布到 %DST%\
echo   公开站点：https://h-icar.cn/
echo   审核后台：https://h-icar.cn/admin/
echo 接下来执行：
echo   git add docs
echo   git commit -m "deploy h5"
echo   git push
pause
