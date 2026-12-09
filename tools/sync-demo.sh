#!/bin/bash
# Копирует актуальный зимний слой в docs/ для онлайн-демо (GitHub Pages).
cd "$(dirname "$0")/.." && cp src/winter.css src/winter-renderer.js docs/ && cp assets/backgrounds/winter-night.jpg docs/ && echo "docs/ обновлён"
