# รายงานฐานข้อมูล Hotspot ภาคการเกษตร | กรมส่งเสริมการเกษตร (สสก. 1–6)

เว็บแอปพลิเคชัน Dashboard และแผนที่ GIS สำหรับติดตามและวิเคราะห์จุดความร้อน (Hotspot) ภาคการเกษตรจากดาวเทียม VIIRS ครอบคลุมทั้ง 77 จังหวัด แบ่งตามเขตสำนักงานส่งเสริมและพัฒนาการเกษตรที่ 1–6 (สสก. 1–6)

---

## ความสามารถหลัก
- **เปิดให้บุคคลทั่วไปดูข้อมูลได้ทันที (Public First)** ไม่ต้องล็อกอิน
- **เชื่อมต่อฐานข้อมูล Google Sheets รายวันอัตโนมัติ** ผ่าน CSV Export (`gviz/tq?tqx=out:csv`) รองรับหลายแท็บรายเดือน/ข้ามปี พ.ศ. พร้อมระบบตัดข้อมูลซ้ำด้วย `HotSpotID` อัตโนมัติ และสลับไปใช้ข้อมูลสำรอง (`public/data/hotspot_fallback.csv`) เมื่อเชื่อมต่อไม่สำเร็จ
- **แถบตัวกรองกลาง (Global Filter Bar)** กรองช่วงวันที่ พ.ศ., เดือน/ปี, เขต สสก. 1–6 (เลือกได้หลายเขต), จังหวัด, อำเภอ, ค้นหาตำบล/หมู่บ้าน, พื้นที่รับผิดชอบ, การใช้ที่ดิน และระดับความเชื่อมั่น
- **6 แท็บวิเคราะห์ครบถ้วน**:
  1. ภาพรวม (Overview KPI + กราฟรายวัน + เปรียบเทียบ สสก. 1–6 + Top 10 จังหวัด + Donut การใช้ที่ดิน)
  2. รายวัน / สสก. 1–6 (Heat Table เมทริกซ์คลิกดูรายละเอียดรายเซลล์ได้)
  3. รายเดือน & เปรียบเทียบ (ตาราง + Grouped Bar + คำนวณ % YoY อัตโนมัติ + สถานะแท็บที่โหลด)
  4. พื้นที่รับผิดชอบ / การใช้ที่ดิน (KPI รายรหัส + Stacked Bar + Cross-tab พร้อมปุ่มกรองไปแผนที่)
  5. วิเคราะห์เชิงลึก & ตารางข้อมูล (FRP Histogram & Top 10, ระยะห่างหมู่บ้าน, เรดาร์ 8 ทิศ, Data Quality Audit, คัดกรอง PII อัตโนมัติ, ตารางค้นหา/เรียง/แบ่งหน้า)
  6. แผนที่พิกัด GIS (Leaflet + MarkerCluster, Basemap 3 แบบ, Click-to-Inspect Drawer, Export Map PNG)
- **ระบบส่งออก 3 รูปแบบ**: CSV (UTF-8 BOM), Excel (.xlsx 3 ชีต), Infographic PNG (4:5 และ 16:9 พร้อม Caption) และ Map PNG
- **ล็อกสิทธิ์ตั้งค่าแหล่งข้อมูลด้วย Firebase Auth** เฉพาะอีเมลใน `VITE_ADMIN_EMAILS`

---

## วิธีเชื่อมต่อ Google Sheets

1. สร้างไฟล์ Google Sheets และแยกแท็บตามเดือน เช่น `ต.ค. 2568`, `พ.ย. 2568`, `ธ.ค. 2568` โดยใช้หัวคอลัมน์มาตรฐาน 48 คอลัมน์ (เริ่มด้วย `HotSpotID`, `LATITUDE`, `LONGITUDE`, ...)
2. กดปุ่ม **Share (แชร์)** แล้วตั้งค่าเป็น **Anyone with the link → Viewer (ทุกคนที่มีลิงก์สามารถดูได้)**
3. คัดลอก **Sheet ID** จาก URL:
   `https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit`
4. กำหนดค่าในไฟล์ `.env` หรือใน Environment Variables บน Vercel:
   ```env
   VITE_GOOGLE_SHEET_ID=your_google_sheet_id
   VITE_SHEET_TABS=ต.ค. 2568,พ.ย. 2568,ธ.ค. 2568
   ```

---

## การรันทดสอบบนเครื่อง (Local Development)

```bash
# 1. ติดตั้งแพ็กเกจทั้งหมด
npm install

# 2. คัดลอกไฟล์ตัวอย่างตัวแปรสภาพแวดล้อม (ไม่บังคับ หากไม่ตั้งค่าจะใช้ข้อมูลสำรองอัตโนมัติ)
cp .env.example .env

# 3. รันเซิร์ฟเวอร์พัฒนา
npm run dev

# 4. ทดสอบ Build สำหรับ Production
npm run build
```

---

## การ Deploy ขึ้น Vercel

1. Push โค้ดขึ้น GitHub Repository
2. เข้าเว็บไซต์ [Vercel](https://vercel.com/) → เลือก **Add New Project** → นำเข้า Repository
3. ระบบจะตรวจจับ Vite อัตโนมัติ (`Build Command: npm run build`, `Output Directory: dist`) และใช้ไฟล์ `vercel.json` สำหรับ SPA Rewrite และ Cache Header
4. ไปที่ **Settings → Environment Variables** และเพิ่มตัวแปรตาม `.env.example`:
   - `VITE_GOOGLE_SHEET_ID`
   - `VITE_SHEET_TABS`
   - `VITE_FIREBASE_API_KEY` *(ไม่บังคับ — หากเว้นว่าง แอปจะปิดปุ่มแก้ไข Admin อัตโนมัติ)*
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_ADMIN_EMAILS` *(คั่นหลายอีเมลด้วยเครื่องหมาย `,`)*
5. กด **Deploy** เพื่อเปิดใช้งานจริงบน HTTPS
