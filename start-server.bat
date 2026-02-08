@echo off
chcp 65001 >nul
title Стартиране на сървъра за Quiz App...
cd /d %~dp0

echo 🔄 Инсталиране на зависимости...
call npm install

echo 🚀 Стартиране на сървъра...
call npm start

echo ✅ Готово!
pause

