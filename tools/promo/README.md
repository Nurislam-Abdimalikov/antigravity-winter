# 🎬 Промо-ролик для TikTok и Reels

Две версии: **v2** (`tools/promo/v2/`) — основная, с моушн-дизайном: 3D-окна в пространстве, движения камеры, кинетическая типографика шрифтом Unbounded, ночное небо с северным сиянием, снег в глубине, 3D-карусель сезонов, салют на весь кадр, трейлерный звук с битом и цветокоррекция. **v1** (файлы в этой папке) — простая версия: окно на весь экран с субтитрами.

### v2 — быстро

```bash
python3 -m http.server 8766 &                                                   # из корня репозитория
PAGE=tools/promo/v2/index.html OUTDIR=out2 node tools/promo/render.mjs frames seg.json 30
python3 tools/promo/v2/mix.py
cd tools/promo/out2 && ffmpeg -framerate 30 -i frames/f%05d.jpg -i mix.wav \
  -filter_complex "[0:v]format=gbrp,split[a][b];[b]curves=all='0/0 0.55/0.05 1/1',gblur=sigma=16[g];[a][g]blend=all_mode=screen:all_opacity=0.30,eq=contrast=1.04:saturation=1.06,noise=alls=3:allf=t,format=yuv420p[v]" \
  -map "[v]" -map 1:a -c:v libx264 -profile:v high -preset slow -crf 18 -maxrate 22M -bufsize 44M \
  -af "loudnorm=I=-14:TP=-1.0:LRA=9" -c:a aac -b:a 192k -movflags +faststart -shortest antigravity-winter-promo-v2.mp4
```

Озвучка берётся из `tools/promo/out/voice.mp3`, тайминги — из `seg.json` (см. ниже). Цветокоррекция делается в RGB (`format=gbrp`), иначе наложение «screen» красит кадр в фиолетовый.

---

## v1

Вертикальный ролик 1080×1920, 30 fps, около 33 секунд. На экране работает настоящий зимний слой (`src/winter-renderer.js` и `src/winter.css`), а не нарисованная анимация.

| Файл | Что делает |
|---|---|
| `index.html` | сцена: вертикальное окно Antigravity, субтитры, курсор, цифры 3-2-1, заставка |
| `timeline.js` | сценарий: какая фраза озвучки запускает какой эффект |
| `seg.json` | тайминги фраз озвучки (начало и конец каждой фразы), моменты «три — два — один», длина ролика |
| `render.mjs` | рендер кадр за кадром через Chrome без окна с «виртуальными часами» — анимации плавные при любой скорости рендера |
| `mix.py` | звук: голос + синтезированная музыка и эффекты (удар, вжух, тики, залпы, треск, колокольчики) |

## Как пересобрать

Нужны Chrome, Node 22+, Python 3 с numpy и scipy, ffmpeg.

1. **Озвучка.** Сгенерируй голос (мы брали ElevenLabs, голос *Adam — Compelling*, модель Eleven v4) и положи в `tools/promo/out/voice.mp3`. Текст:

   > [serious] Стоп. Твой Antigravity до сих пор выглядит вот так? Скучно. [excited] Смотри, что я с ним сделал! Снег, который разлетается от курсора. Гирлянда, сугробы — и даже снеговики. Агент думает — над окном северное сияние. Свои фото и видео на фоне. Метель или весна — как захочешь. [whispers] А ровно в полночь — обратный отсчёт... Три... два... один... [excited] И настоящий салют — прямо в редакторе! Это Antigravity Winter. Бесплатно, ставится одной командой. Ссылка — в профиле.

2. **Тайминги.** Если озвучка новая, найди паузы и поправь `seg.json` — 14 фраз в порядке текста:

   ```bash
   ffmpeg -i tools/promo/out/voice.mp3 -af silencedetect=noise=-28dB:d=0.07 -f null - 2>&1 | grep silence_
   ```

3. **Кадры, звук, видео** (из корня репозитория):

   ```bash
   python3 -m http.server 8766 &
   node tools/promo/render.mjs stills tools/promo/seg.json 1,5,12,22,25,30   # пробные кадры
   node tools/promo/render.mjs frames tools/promo/seg.json 30               # все кадры
   python3 tools/promo/mix.py
   cd tools/promo/out && ffmpeg -framerate 30 -i frames/f%05d.jpg -i mix.wav \
     -c:v libx264 -profile:v high -preset slow -crf 17 -pix_fmt yuv420p \
     -af "loudnorm=I=-14:TP=-1.0:LRA=9" -c:a aac -b:a 192k -movflags +faststart -shortest \
     antigravity-winter-promo.mp4
   ```

Всё, что получается в процессе (кадры, голос, микс, видео), лежит в `tools/promo/out/` и в git не попадает.

Текст на экране держится в «безопасной зоне» TikTok и Reels: не под вкладками сверху, не под кнопками справа и не под описанием снизу.
