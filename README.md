# Lotto-Private (Lucky Board)

เว็บแทงหวยแบบเครดิตเล่น (ไม่ใช่เงินจริง) แยก 3 ส่วนตาม URL แต่ละส่วนมีหน้าเข้าสู่ระบบของตัวเอง

**2 โหมด** (`shared/js/config.js` เลือกให้เอง):
- **ระบบจริง** (เว็บบน Vercel): ใช้ฐานข้อมูล Supabase ผ่าน `shared/js/api.js`
- **demo** (เปิดไฟล์ในเครื่อง / หน้าตัวอย่าง / ใส่ `?demo=1`): ข้อมูลจำลองในเบราว์เซอร์ผ่าน `shared/js/api-mock.js` ใช้บัญชีทดลองในตาราง · ใส่ `?demo=0` เพื่อกลับไปใช้ระบบจริง

| URL | สำหรับ | บัญชีทดลอง (demo) |
|---|---|---|
| `/member/` | สมาชิก: แทงหวย ดูบิล บัญชี ผลรางวัล | `demo` / `1234` |
| `/agent/` | เอเย่นต์ (หัวสาย): สมาชิก/แอดมิน/เอเย่นต์ลูกในสาย อัตราจ่าย/ส่วนลด ยอดรับต่อเลข เลขจ่ายครึ่ง เลขปิดรับ บิลในสาย บัญชีการเงิน (ได้/เสียของสมาชิก) | `agent1` / `1234` |
| `/admin/` | แอดมิน (คนในสาย agent1): ลงเลขปิดรับของสายได้อย่างเดียว | `admin` / `1234` |
| ทุกส่วน | เจ้าของเว็บ: เข้าได้ทุกส่วน สลับส่วนจากแถบข้าง · ใน `/admin/` มีเมนูงานกลาง (ออกผล ผู้ใช้ทั้งหมด ตลาด) และเลือกดูแลสายไหนก็ได้ | `owner` / `owner1234` |

ลำดับบทบาท: เจ้าของเว็บ → เอเย่นต์ (→ เอเย่นต์ลูก ได้อีก 1 ชั้น) · แอดมินและสมาชิกอยู่ในสายของเอเย่นต์ (แอดมินลงเลขปิดรับได้อย่างเดียว)
เอเย่นต์ลูกมีสายแยกของตัวเอง ตั้งอัตราจ่าย/ส่วนลดได้ไม่เกินที่เอเย่นต์แม่ได้

`/` จะพาไป `/member/`

## โครงโฟลเดอร์

```
index.html            → ส่งไป member/
vercel.json           → บังคับ / ท้าย URL (/admin → /admin/)
shared/               ใช้ร่วมกันทุกส่วน
  css/base.css        สี ธีม โครงหน้า ปุ่ม ตาราง modal animation
  js/data.js          ตลาด ประเภทการแทง แพ็กเกจอัตราจ่ายเริ่มต้น
  js/config.js        URL + publishable key ของ Supabase · เลือกโหมดจริง/demo
  js/api.js           ชั้นข้อมูลระบบจริง (Supabase)
  js/api-mock.js      ชั้นข้อมูลจำลอง (demo) ชื่อฟังก์ชันเดียวกับ api.js
  js/ui.js            แถบข้าง/เมนูของแต่ละส่วน ตรวจล็อกอิน นาฬิกา modal toast ธงประเทศ
member/               index.html (เข้าสู่ระบบ) home bet bills report results manual + css/ js/
agent/                index.html (เข้าสู่ระบบ) home members rates limits numbers bills + css/ js/
admin/                index.html (เข้าสู่ระบบ) closed (แอดมิน) + home results users markets (เจ้าของเว็บ) + css/ js/
supabase/             migrations/ (ตาราง สิทธิ์ ฟังก์ชัน) + seed.sql + functions/manage-user (สร้างผู้ใช้ / ตั้งรหัสผ่าน)
docs/DATABASE.md      อธิบายฐานข้อมูลและขั้นตอนตั้งค่า Supabase
```

ทุกหน้า (html) มีไฟล์ css และ js ของตัวเองในโฟลเดอร์ของส่วนนั้น ลำดับโหลดสคริปต์:
`data.js` → `config.js` → supabase-js (CDN) → `api-mock.js` → `api.js` → `ui.js` → `js/<หน้า>.js`

## การเข้าสู่ระบบ

- แต่ละส่วนมี session แยกกัน ล็อกอินที่ `/admin/` ไม่ได้ล็อกอิน `/member/` ให้ด้วย
- บัญชีเข้าได้เฉพาะส่วนของบทบาทตัวเอง (เช่น สมาชิกเข้า `/admin/` ไม่ได้) ยกเว้นเจ้าของเว็บ
- ระบบจริง: ชื่อผู้ใช้แปลงเป็นอีเมล `<username>@users.luckyboard.local` ใน Supabase Auth
- demo: ข้อมูลอยู่ใน localStorage key `lotto-demo-v5` (ล้างได้ที่หน้าคู่มือของสมาชิก)
- session เก็บใน `sessionStorage`: ปิดแท็บ/เบราว์เซอร์ต้องล็อกอินใหม่ · ไม่ได้ใช้งาน 30 นาทีออกจากระบบอัตโนมัติ

## ขึ้น GitHub และ Vercel

เป็นไฟล์ static ไม่ต้อง build: `git add -A` → `git commit` → `git push`
Vercel: Add New → Project → เลือก repo → Framework Preset **Other** → Build Command ว่าง → Deploy

ห้าม commit `.env` หรือ `service_role` / `secret key` ของ Supabase (`.gitignore` กันไว้แล้ว)
publishable key ใน `config.js` เปิดเผยได้ สิทธิ์ทั้งหมดคุมด้วย RLS

ขั้นตอนตั้งค่า Supabase ทั้งหมดอยู่ใน `docs/DATABASE.md`
