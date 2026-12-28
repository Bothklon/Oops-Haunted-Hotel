# Oops! Haunted Hotel — สเปกและจุดเชื่อมต่อระบบเสียง เฟส 1

ไฟล์หลัก: `src/audio/sfx.js` (Vanilla JS ES Module, Web Audio API ล้วน ไม่มีไฟล์เสียงโหลดเพิ่ม)
คงความเข้ากันได้ 100% กับ API และคิวเดิม 9 ตัวจาก v0.2 โดยไม่แก้ลอจิกเกม เรนเดอเรอร์ PixiJS หรือ HTML UI

## 1. รายการคิวเสียงทั้งหมด (20 คิว)

### คิวเดิม (v0.2 — 9 คิว)
| ชื่อคิว | การใช้งาน | ความดัง (Gain) | Cooldown | ซ้อนได้ |
|---|---|---|---|---|
| `night_start` | เริ่มคืนใหม่ (กระดิ่งต่ำ + ลมกระดาษ) | 0.55 (priority) | 1500 ms | 1 |
| `coin` | รับเงินค่าห้องจบคืน | 0.30 | 70 ms | 3 |
| `scare` | ผีหลอกแขกทั่วไป | 0.50 | 180 ms | 2 |
| `buy` | ซื้อของ/อัปเกรดทั่วไป | 0.50 | 120 ms | 2 |
| `page_flip` | เปิด/ปิดแท็บล่าง (คงชื่อเดิมไว้) | 0.35 | 120 ms | 2 |
| `seal_break` | ตราครั่งแตกผ่านงวด | 0.70 (priority) | 600 ms | 1 |
| `devil_note` | ปีศาจส่งโน้ตแซว | 0.45 (priority) | 500 ms | 1 |
| `error` | เงิน/ความกลัวไม่พอ (เคาะกระดาษเบาๆ) | 0.35 | 250 ms | 1 |
| `ending` | ฉีกสัญญาเข้าฉากจบ | 0.55 (priority) | 3000 ms | 1 |

### คิวใหม่เฟส 1 (11 คิว — ตรงชุดเดียวกับ `dialogue_th.json` และ `phase1_deals_th.json`)
| ชื่อคิว | การใช้งาน | โทนเสียงกระดาษ | ความดัง (Gain) | Cooldown | ซ้อนได้ |
|---|---|---|---|---|---|
| `paper_flip` | เปิดหน้าสมุด/การ์ดดีล (ตรงกับ JSON) | พลิกหน้ากระดาษคมๆ | 0.35 | 120 ms | 2 |
| `paper_rustle` | กระดาษขยับ/เปลี่ยนบรรยากาศ/พักผี | เสียดสีกระดาษแห้งเบาๆ | 0.28 | 140 ms | 2 |
| `stamp_thud` | ประทับตราตกลงดีล/เปลี่ยนธีม/ผ่านงวด | ปั๊มตราไม้ลงกระดาษ | 0.55 (priority) | 180 ms | 2 |
| `bell_ding` | กระดิ่งเคาน์เตอร์ (คอมโบ/ของแต่ง/ดีล) | กระดิ่งทองเหลืองใส | 0.42 | 120 ms | 2 |
| `ui_tap` | กดปุ่มกระดาษ/ปฏิเสธดีล | เคาะการ์ดกระดาษสั้นๆ | 0.24 | 65 ms | 3 |
| `popup_open` | เปิดการ์ดดีล/หน้าต่าง Pop-up | พับกางกระดาษป๊อปอัป | 0.38 | 150 ms | 2 |
| `cash_burst` | แบงก์ปลิว/ขายคลิป/ทิปไวรัล | กระพือแบงก์ + ประกายเหรียญ | 0.44 | 220 ms | 2 |
| `scare_match` | หลอกตรงจุดอ่อนแขก (`matched === true`) | ผีหลอก + กระดิ่งโบนัสใส | 0.54 | 180 ms | 2 |
| `ghost_rest` | กดให้ผีพัก | ถอนหายใจกระดาษนุ่มๆ | 0.30 | 200 ms | 2 |
| `ghost_wake` | กดปลุกผีกลับมาทำงาน | กระพือกระดาษขึ้น + ปิ๊งเบาๆ | 0.34 | 200 ms | 2 |
| `floor_scroll` | เปลี่ยนชั้นตึก | รูดกระดาษแผ่วๆ | 0.18 | 220 ms | 1 |

## 2. API ใหม่สำหรับ Lead Programmer
- **`sfx.playJuice(juiceOrCue)`** — ส่ง object `{ sfx: "stamp_thud" }` จาก `dialogue_th.json` หรือ `phase1_deals_th.json` เข้าไปตรงๆ ได้เลย ถ้าไม่มีชื่อคิวหรือค่าเป็น `null` จะข้ามอย่างปลอดภัย (ไม่แครช)
- **`sfx.setTime(progress)`** (`0..1`) — ปรับเสียงบรรยากาศ (Night Ambient) แบบลื่นไหลตามเวลาในคืน (หัวค่ำอุ่น -> เที่ยงคืนโหวงเบาๆ -> ใกล้เช้าโปร่งขึ้น) ใช้ระดับเสียงต่ำ (`0.055` ใต้ master) ไม่กลบ SFX และเริ่มทำงานเฉพาะหลัง `unlock()`
- **`sfx.setAmbient(bool)` / `sfx.isAmbientEnabled()`** — เปิด/ปิดเสียงบรรยากาศแยกได้ และจำค่าใน `localStorage` (`oopsHotel.sfx.ambient`)
- **`sfx.getVolume()` / `sfx.listCues()`** — อ่านระดับเสียงปัจจุบันและรายชื่อคิวทั้งหมด

## 3. จุดเสียบใช้งานใน `src/game/main.js` (แนะนำ 5 จุด)
1. **ใน ticker (เปลี่ยนสีท้องฟ้า):** เพิ่ม `sfx.setTime(Math.min(1, clock / cfg.nightSeconds));` ต่อจาก `scene.setTime(...)`
2. **ตอนผีหลอก:** เปลี่ยน `sfx.play('scare')` เป็น `sfx.play(e.matched ? 'scare_match' : 'scare')`
3. **ตอนกดพัก/ปลุกผี (`dataset.rest`):** เปลี่ยน `sfx.play('page_flip')` เป็น `sfx.play(targetGhost.resting ? 'ghost_rest' : 'ghost_wake')`
4. **ตอนเปลี่ยนธีม/ซื้อของแต่ง:** เรียก `sfx.playJuice(talk.themes?.[wanted.id]?.juice)` หรือ `sfx.play('stamp_thud')`
5. **ตอนเปิดดีลปีศาจ/เลือกข้อดีล:** เรียก `sfx.playJuice(deal.juice)` ตอนเปิดการ์ด และ `sfx.playJuice(choice.juice)` ตอนเลือก

## 4. มาตรฐานมือถือและ Gain Staging
- **Master & Limiter:** `MASTER = 0.8` ผ่าน `DynamicsCompressorNode` (`threshold -10dB`, `ratio 12`, `attack 3ms`, `release 200ms`) กันเสียงแตกบนลำโพงมือถือ
- **Polyphony & Variation:** จำกัดสูงสุด 8 เสียงพร้อมกัน + สุ่ม pitch (`0.96–1.04`) และ gain (`0.90–1.05`) ทุกครั้ง + disconnect node หลังจบเสียง ป้องกัน memory leak เมื่อเล่นยาว 10 ชั่วโมง
- **Mobile Autoplay & Background:** ปลดล็อกด้วย 1-sample silent buffer หลังแตะจอครั้งแรก, พัก `AudioContext` และเฟด Ambient ลงเมื่อพับหน้าจอ (`visibilitychange`)
