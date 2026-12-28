# Oops! Haunted Hotel — สเปกดีไซน์หน้าเคาน์เตอร์ (แขก + ผี)

ออกแบบตามมาตรฐาน `shadow-box-art-direction`, `ux-ui-ref-papercut` และ `web-game-perf-playbook`

## 1. ไฟล์ที่ส่งมอบพร้อมเสียบใช้งาน
- **งานภาพเคาน์เตอร์ (`src/art/counter.js`):**
  - `counterBackdrop(mode, eventKind)` — ฉากหลังกระดาษตัดสีน้ำขนาด `360×196` (อบ 2x ไม่มี filter) รองรับ `mode = 'guest' | 'ghost'` และ `eventKind = 'holiday'` (ธงราววันหยุดยาว)
  - `counterForeground(mode)` — ขอบโต๊ะเคาน์เตอร์ด้านหน้า (แยกเลเยอร์ให้ตัวละครยืน *หลัง* โต๊ะได้มิติกล่อง Shadow-Box): ฝั่งแขกมีกระดิ่งทองเหลือง+สมุดลงทะเบียน, ฝั่งผีมีผ้าปูไวน์+ม้วนสัญญาตราครั่ง+เทียน
  - `counterSceneUrls(mode, eventKind)` — คืน `{ bg, fg }` พร้อมเสียบเข้า `<img>` ใน HTML Overlay ได้ทันที
  - `warmCounterTextures(renderer)` — พรีอัปโหลด Texture ขึ้น GPU ล่วงหน้า
- **ภาพตัวละครครึ่งตัวหน้าเคาน์เตอร์ (`src/art/counter-portraits.js`, รีเอกซ์พอร์ตผ่าน `counter.js`):**
  - `guestPortraitUrl(id, variant, mood)` — ภาพครึ่งตัวกระดาษตัดสีน้ำขนาด `120×132` (อบ 2x on-demand) สัดส่วนหัวโตมีคอ-หู-ไหล่-พร็อพชัด ครบแขก 20 ลุค พร้อมสีหน้าจัดจ้าน 6 อารมณ์ (`calm`, `nervous`, `smug`, `shock`, `happy`, `suspicious`)
  - `ghostPortraitUrl(id, variant, mood)` — ภาพครึ่งตัวผี 9 ลุค พร้อมสีหน้า 4 อารมณ์ (`sassy`, `tired`, `hyped`, `happy`)
- **สไตล์ HUD หน้าเคาน์เตอร์ 390px (`src/game/ui_counter.css`):**
  - รองรับระบบคิวต่อเนื่องในหน้าเดียว (`.counter-actor.is-entering / is-leaving / is-bounce / is-shake`) ไม่ต้องปิด-เปิด Modal ใหม่ทุกแขก
  - ปุ่มช้อยส์สูง `>= 52px` แยกสีแถบซ้ายตามผลลัพธ์ (`is-money`, `is-fear`, `is-rest`), ฟอนต์ไทย `>= 14–15px` (`line-height >= 1.45–1.6`)
  - ใส่ `contain: layout paint style` ทุกกล่อง, ไม่มี CSS `blur`/`filter`, ขยับด้วย `transform` + `opacity` ล้วน
- **หน้าพรีวิวโต้ตอบได้ (`tools/counter-preview.html`):** กดสลับดูได้ครบ 3 แบบ (เคาน์เตอร์รับแขกปกติ, อีเวนต์วันหยุดยาว, โต๊ะคุยกับผี), ปุ่ม `สลับหน้า` และคลิกช้อยส์เพื่อดูสีหน้าโต้ตอบทันที

## 2. งบ VRAM และประสิทธิภาพ
- อบฉากหลัง+ขอบโต๊ะรวม 4 แผ่น (`360×196` ที่ 2x) ใช้ VRAM รวม ~**2.2 MB** (หรือ ~1.1 MB ต่อโหมด) และอบภาพครึ่งตัวขนาด `120×132` (2x) แบบ **on-demand** ตามแขก/ผีที่โผล่จริง (~0.25 MB ต่อรูป)
- โครง DOM รองรับ **DOM Recycling** (เวียนใช้ `.counter-choice` และ `.counter-actor` ชุดเดิมตอนสลับคิว)
