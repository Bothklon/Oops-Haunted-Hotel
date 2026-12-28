# Oops! Haunted Hotel — สเปกงานภาพและ UI เฟส 1 (10-Hour Expansion)

อ้างอิงมาตรฐานจาก `shadow-box-art-direction`, `ux-ui-ref-papercut` และ `web-game-perf-playbook`
รักษา DNA กระดาษตัดสีน้ำ 70% เดิมจาก `ART.md` และเพิ่มชุดอาร์ตสำหรับระบบเฟส 1 (ตึกเลื่อนได้, ธีมห้อง 4 แบบ, จุดอ่อนแขก 4 ทาง, ผีรายตัวพร้อมความอึด/พัก) โดยไม่แก้ลอจิกเกมหรือระบบเซฟ

## 1. ไฟล์ใหม่ที่พร้อมเสียบใช้งาน
- **PixiJS Art Module:** `src/art/themes.js`
  - `themeOverlay(themeId)` — เลเยอร์ของแต่งธีมห้องแบบกระดาษตัดสีน้ำ (`candle`, `musicbox`, `dollhouse`, `mirror_hall`) ขนาด 82×82px (อบ 2x ครั้งเดียว, `classic` คืน `null` ไม่เปลือง Sprite)
  - `themePreviewUrl(themeId, luxury, variant)` — รูปตัวอย่างห้อง+ธีมสำหรับร้านค้า HTML HUD
  - `phobiaBadge(trait)` — เหรียญกระดาษตัด 22×22px (`dark`, `sound`, `doll`, `mirror`) สำหรับแปะบนฉาก PixiJS
  - `restRibbon()` — ป้ายกระดาษ "Zzz" 34×18px สำหรับผีที่กำลังพัก
  - `matchSpark()` — ดาวกระดาษสีทอง 16×16px สำหรับจังหวะหลอกตรงจุดอ่อน (`matched = true`)
  - `warmPhase1Textures(renderer)` — อัปโหลด Texture ขึ้น GPU ล่วงหน้ากันสะดุดตอนเปิดร้านครั้งแรก
- **UI SVG Icons (วาดมือ 9 ชิ้น ไม่มีอิโมจิ ไม่มี `<filter>`):** `assets/ui/`
  - จุดอ่อน 4 ทาง: `trait-dark.svg`, `trait-sound.svg`, `trait-doll.svg`, `trait-mirror.svg`
  - ระบบผีและตึก: `stamina.svg`, `rest.svg`, `theme.svg`, `floors.svg`, `combo.svg`
- **HTML/CSS Overlay เสริม:** `src/game/ui_phase1.css`
  - แถบนำทางชั้นตึกด้านขวา (`.floor-rail`, `.floor-tab`)
  - ป้ายจุดอ่อน/ความถนัด (`.trait-chip[data-trait="..."]`)
  - แถบความอึดผี 3 ระดับ (`.stam`, `.is-tired`, `.is-exhausted`, `.rest-pill`)
  - การ์ดธีมห้องในร้านค้า (`.theme-item`, `.theme-thumb`) และคำใบ้ลากตึก (`.scroll-hint`)

## 2. วิธีเสียบเข้ากับโค้ดของ Lead Programmer (5 จุดสั้นๆ)
1. **ใน `src/game/scene.js`:**
   - `import { themeOverlay, restRibbon, matchSpark, warmPhase1Textures } from '../art/themes.js';`
   - ใน `build()` หลังเพิ่ม `view` ของห้อง: ถ้า `const ov = themeOverlay(themeId);` ไม่เป็น `null` ให้ `room.addChild(sprite(ov, -art.ROOM.w / 2, -art.ROOM.h))`
   - ใน `build()` สำหรับผีที่ `resting === true`: วาง `sprite(restRibbon(), 0, -28, 0.5, 0.5)` บนตัวผี
   - ใน `scare()` เมื่อ `matched === true`: ใช้ `matchSpark()` แทน `art.twinkle()`
   - ช่วง init หลังสร้าง `app`: เรียก `warmPhase1Textures(app.renderer)`
2. **ใน `src/game/main.js`:**
   - `import { themePreviewUrl } from '../art/themes.js';`
   - ใน `thumb(item)` กรณี `item.type === 'theme'`: คืน `themePreviewUrl(item.id, state.luxury, (item.roomIndex ?? 0) % 4)`
   - ผูกปุ่ม `.floor-tab` กับ `scene.focusFloor(floorIndex)`
3. **ใน `index.html`:** เพิ่ม `<link rel="stylesheet" href="src/game/ui_phase1.css">` ต่อท้าย `ui.css`

## 3. โครง UX มือถือแนวตั้ง 390px (`ux-ui-ref-papercut`)
- **จุด UX ที่ใช้จริง 4 ข้อ:**
  1. **สายตาไม่หลุดจากตึก:** แถบนำทางชั้น (`.floor-rail`) ชิดขวา กว้าง 44px ให้ห้องทั้ง 4 คอลัมน์ตรงกลางยังเห็นชัด
  2. **จับคู่จุดอ่อนได้ทันที:** ใช้สีและไอคอนชุดเดียวกันทั้งบนฉาก PixiJS (`phobiaBadge`) และในเมนูล่าง (`.trait-chip`)
  3. **แยกสถานะผีเหนื่อย/พักด้วย 2 สัญญาณ:** สีหลอด 3 ระดับ (เขียวอมฟ้า -> ส้ม -> แดง) + ป้าย "Zzz" บนตัวผี ไม่พึ่งความจางอย่างเดียว
  4. **นิ้วโป้งกดถึงหมด:** ปุ่มนำทางชั้นและปุ่มพักผีทุกปุ่ม `>= 44×44px` ฟอนต์ไทย `>= 14px`, `line-height >= 1.5` ไม่ตัดสระ/วรรณยุกต์

```text
+-----------------------------------+ 390px
| [คืนที่ 1]   ooooo          [เสียง] |  <- Top Ledger (paper)
| [เงิน xxxx]      [ความกลัว xxxx]   |
| [พระจันทร์] ==============         |
+-----------------------------------+
|  [ตึกโรงแรม 4 คอลัมน์ ลากขึ้น-ลง]   | [VIP]
|  +----+ +----+ +----+ +----+      | [ 3 ] <- Floor Rail
|  |ห้อง | |ห้อง | |ห้อง | |ห้อง |      | [ 2 ]    (44x44px)
|  +----+ +----+ +----+ +----+      | [ 1 ]
|        (ลากขึ้น-ลงดูแต่ละชั้น)       | [ใต้]
|  [หน้าปีศาจ] ข้อความแซว...          |
+-----------------------------------+
| [อัปโรงแรม] [สมุดสัญญา] [จ้างผี]     |  <- Bottom Tabs
+-----------------------------------+
```

## 4. งบ VRAM และเช็กลิสต์ประสิทธิภาพ (`web-game-perf-playbook`)
- **ไม่รีเบกห้องคูณธีม:** ใช้เลเยอร์ Overlay 4 ชิ้น (`4 × 164×164 × 4 bytes ≈ 0.43 MB`) แทนการอบห้องแยก `4×7×5 = 140` ใบ (ประหยัด ~14.6 MB VRAM)
- **รวม VRAM เพิ่มทั้งเฟส 1:** `< 0.6 MB` (ปลอดภัยสำหรับ iOS Safari)
- **Zero Runtime Filter:** ไม่มี `DropShadowFilter` ใน PixiJS และไม่มี `backdrop-filter` / `blur()` ใน `ui_phase1.css`
- **DOM Containment & GPU Transform:** ใส่ `contain: layout paint style` ที่ `.floor-rail` และ `.scroll-hint`, แอนิเมชันใช้เฉพาะ `transform` และ `opacity`
