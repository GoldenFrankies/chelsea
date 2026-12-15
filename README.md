# CHELSEA — Chelsea FC (Phantom Glass Hub)

เว็บไซต์แฟนคลับและบอทแจ้งเตือน Discord สำหรับทีม **Chelsea FC** โทนสี **Chelsea Royal Blue + Deep Navy + Gold** (ฟรี 100% / 0 บาท)

## วิธีเปิดดูเว็บไซต์บนเครื่อง
1. เข้าไปที่โฟลเดอร์ `chelsea` บนหน้า Desktop (`C:\Users\kaise\OneDrive\Desktop\chelsea`)
2. ดับเบิลคลิกไฟล์ `index.html` เพื่อเปิดดูในเบราว์เซอร์ (Chrome / Edge) ได้ทันที

## โครงสร้างไฟล์
- `index.html` — หน้าเว็บหลัก SPA (Home, Matches, Standings, Squad, Lineup Modal, Mobile Bottom Navigation)
- `css/styles.css` — ธีม Phantom Glass โทนน้ำเงินเชลซี + กรมท่าเข้ม + ทอง
- `js/data.js` — ข้อมูลสโมสรเชลซี (ก่อตั้ง 1905, สนาม Stamford Bridge, ถ้วยรางวัลจริง), ขุมกำลังนักเตะชุดปัจจุบัน 2026/27 (30 คน แยกตำแหน่งปีก + GK มือ 1–4) และนักเตะปล่อยยืมตัว (On Loan 5 คน)
- `js/live-api.js` — ดึงข้อมูลสดฟรี 100% จาก ESPN Public API (`CHELSEA_ESPN_ID = "363"`)
- `js/app.js` — ระบบแคช `localStorage`, จำหน้าด้วย URL Hash, Hero อัตโนมัติ (นับถอยหลัง 4 ช่อง / โหมด LIVE / พักครึ่ง), Modal แผนการยืนตาม `position.abbreviation`, ตารางคะแนนทุกรายการ และคะแนนนักเตะ/MOTM รายแมตช์
- `discord-notifier/worker.js` — Cloudflare Worker + KV + Cron `* * * * *` แจ้งเตือน Discord ครบทุกเหตุการณ์ (ก่อนแข่ง, 11 ตัวจริง, คิกออฟ, ประตู + Own Goal, ใบเหลือง/แดง, พักครึ่ง, จบเกม + ผู้ทำประตูทั้งหมด + Man of the Match จากสถิติจริง)
