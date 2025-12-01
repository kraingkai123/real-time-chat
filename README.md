# Real-time Chat Application

แอปพลิเคชันแชทแบบ real-time ที่ใช้ Socket.IO และเก็บข้อความในไฟล์ JSON

## คุณสมบัติ

- 💬 แชทแบบ real-time ด้วย Socket.IO
- 🏠 **ระบบห้องแชท (Chat Rooms)** - สร้างและเข้าร่วมห้องแชทได้หลายห้อง
- � **Register Room** - สร้างห้องแชทใหม่ด้วยชื่อที่ต้องการ
- �💾 เก็บข้อความและข้อมูลห้องในไฟล์ JSON (folder `data/`)
- 👥 แสดงข้อความผู้ส่ง (ขวา) และผู้รับ (ซ้าย) แยกกัน
- 👤 แสดงรายชื่อสมาชิกในห้อง
- 🔔 แจ้งเตือนเมื่อมีคนเข้า/ออกจากห้อง
- ⌨️ แสดง typing indicator เมื่อมีคนกำลังพิมพ์
- 📱 Responsive design
- 🎨 UI/UX สวยงาม

## การติดตั้ง

1. ติดตั้ง dependencies:
```bash
npm install
```

2. รัน server:
```bash
npm start
```

หรือรันแบบ development mode:
```bash
npm run dev
```

3. เปิดเว็บเบราว์เซอร์ที่ http://localhost:3000

## วิธีใช้งาน

1. เปิดเว็บเบราว์เซอร์หลายหน้าต่าง
2. ใส่ชื่อผู้ใช้ในแต่ละหน้าต่าง
3. **สร้างห้องแชทใหม่** หรือ **เลือกห้องที่มีอยู่**
4. เริ่มแชทกัน!
5. สามารถกลับไปเลือกห้องอื่นได้ตลอดเวลา

## โครงสร้างโปรเจค

```
realtime-chat/
├── server.js           # Express server และ Socket.IO
├── package.json        # Dependencies
├── data/               # Folder เก็บข้อมูล JSON
│   ├── rooms.json      # ข้อมูลห้องแชททั้งหมด
│   └── messages.json   # ข้อความแยกตามห้อง
└── public/
    ├── index.html      # หน้าเว็บหลัก
    ├── style.css       # สไตล์
    └── script.js       # JavaScript ฝั่ง client
```

## โครงสร้างข้อมูล

### rooms.json
```json
[
  {
    "id": "1234567890",
    "name": "ห้องแชททั่วไป",
    "createdBy": "ผู้ใช้ A",
    "createdAt": "2025-12-01T...",
    "members": [
      {
        "socketId": "abc123",
        "username": "ผู้ใช้ B",
        "joinedAt": "2025-12-01T..."
      }
    ]
  }
]
```

### messages.json
```json
{
  "1234567890": [
    {
      "id": 1234567890,
      "username": "ผู้ใช้ A",
      "text": "สวัสดี",
      "timestamp": "2025-12-01T...",
      "socketId": "abc123",
      "roomId": "1234567890"
    }
  ]
}
```

## เทคโนโลยีที่ใช้

- Node.js
- Express.js
- Socket.IO
- HTML/CSS/JavaScript
