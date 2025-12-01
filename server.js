const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const DATA_DIR = path.join(__dirname, 'data');
const ROOMS_FILE = path.join(DATA_DIR, 'rooms.json');
const MESSAGES_FILE = path.join(DATA_DIR, 'messages.json');
const USER_ROOMS_FILE = path.join(DATA_DIR, 'user-rooms.json');

// สร้าง folder data ถ้ายังไม่มี
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR);
}

// สร้างไฟล์ rooms.json ถ้ายังไม่มี
if (!fs.existsSync(ROOMS_FILE)) {
  fs.writeFileSync(ROOMS_FILE, JSON.stringify([]));
}

// สร้างไฟล์ messages.json ถ้ายังไม่มี (เก็บข้อความแยกตามห้อง)
if (!fs.existsSync(MESSAGES_FILE)) {
  fs.writeFileSync(MESSAGES_FILE, JSON.stringify({}));
}

// สร้างไฟล์ user-rooms.json ถ้ายังไม่มี (เก็บห้องแยกตาม user)
if (!fs.existsSync(USER_ROOMS_FILE)) {
  fs.writeFileSync(USER_ROOMS_FILE, JSON.stringify({}));
}

// Middleware
app.use(express.static('public'));
app.use(express.json());

// API endpoint เพื่อดึงรายการห้องของ user
app.get('/api/rooms/:username', (req, res) => {
  try {
    const { username } = req.params;
    const userRooms = JSON.parse(fs.readFileSync(USER_ROOMS_FILE, 'utf8'));
    const allRooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
    
    // ดึงห้องของ user นี้
    const userRoomIds = userRooms[username] || [];
    const rooms = allRooms.filter(room => userRoomIds.includes(room.id));
    
    res.json(rooms);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load rooms' });
  }
});

// API endpoint เพื่อดึงรายการห้องทั้งหมด (สำหรับค้นหา)
app.get('/api/rooms', (req, res) => {
  try {
    const rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
    res.json(rooms);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load rooms' });
  }
});

// API endpoint สร้างห้องใหม่
app.post('/api/rooms', (req, res) => {
  try {
    const { roomName, createdBy } = req.body;
    
    if (!roomName || !createdBy) {
      return res.status(400).json({ error: 'Room name and creator are required' });
    }

    const rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
    const userRooms = JSON.parse(fs.readFileSync(USER_ROOMS_FILE, 'utf8'));
    
    // ตรวจสอบว่าชื่อห้องซ้ำหรือไม่ (เฉพาะของ user นี้)
    if (!userRooms[createdBy]) {
      userRooms[createdBy] = [];
    }
    
    const userRoomIds = userRooms[createdBy];
    const userExistingRooms = rooms.filter(r => userRoomIds.includes(r.id));
    const existingRoom = userExistingRooms.find(r => r.name.toLowerCase() === roomName.toLowerCase());
    
    if (existingRoom) {
      return res.status(400).json({ error: 'คุณมีห้องชื่อนี้แล้ว' });
    }

    const newRoom = {
      id: Date.now().toString(),
      name: roomName,
      createdBy: createdBy,
      createdAt: new Date().toISOString(),
      members: []
    };

    // บันทึกห้องลง rooms.json
    rooms.push(newRoom);
    fs.writeFileSync(ROOMS_FILE, JSON.stringify(rooms, null, 2));

    // บันทึกห้องลง user-rooms.json
    userRooms[createdBy].push(newRoom.id);
    fs.writeFileSync(USER_ROOMS_FILE, JSON.stringify(userRooms, null, 2));

    res.json(newRoom);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create room' });
  }
});

// API endpoint เพื่อดึงข้อความของห้อง
app.get('/api/messages/:roomId', (req, res) => {
  try {
    const { roomId } = req.params;
    const allMessages = JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
    const roomMessages = allMessages[roomId] || [];
    res.json(roomMessages);
  } catch (error) {
    res.status(500).json({ error: 'Failed to load messages' });
  }
});

// Socket.IO connection
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // เข้าร่วมห้อง
  socket.on('join room', (data) => {
    const { roomId, username } = data;
    socket.join(roomId);
    socket.currentRoom = roomId;
    socket.username = username;

    console.log(`${username} joined room: ${roomId}`);

    // อัปเดตสมาชิกในห้อง
    try {
      const rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
      const userRooms = JSON.parse(fs.readFileSync(USER_ROOMS_FILE, 'utf8'));
      const room = rooms.find(r => r.id === roomId);
      
      if (room) {
        if (!room.members) {
          room.members = [];
        }
        
        // เพิ่มสมาชิกถ้ายังไม่มี
        if (!room.members.find(m => m.socketId === socket.id)) {
          room.members.push({
            socketId: socket.id,
            username: username,
            joinedAt: new Date().toISOString()
          });
          fs.writeFileSync(ROOMS_FILE, JSON.stringify(rooms, null, 2));
        }

        // เพิ่มห้องนี้ให้ user ถ้ายังไม่มี
        if (!userRooms[username]) {
          userRooms[username] = [];
        }
        if (!userRooms[username].includes(roomId)) {
          userRooms[username].push(roomId);
          fs.writeFileSync(USER_ROOMS_FILE, JSON.stringify(userRooms, null, 2));
        }
      }
    } catch (error) {
      console.error('Error updating room members:', error);
    }

    // ส่งข้อความเก่าของห้องนี้ให้ผู้ใช้
    try {
      const allMessages = JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
      const roomMessages = allMessages[roomId] || [];
      socket.emit('load messages', roomMessages);
    } catch (error) {
      console.error('Error loading messages:', error);
    }

    // แจ้งคนอื่นในห้องว่ามีคนเข้ามา
    socket.to(roomId).emit('user joined', {
      username: username,
      timestamp: new Date().toISOString()
    });
  });

  // รับข้อความใหม่
  socket.on('chat message', (data) => {
    const roomId = socket.currentRoom;
    
    if (!roomId) {
      return;
    }

    const message = {
      id: Date.now(),
      username: data.username || 'Anonymous',
      text: data.text,
      timestamp: new Date().toISOString(),
      socketId: socket.id,
      roomId: roomId
    };

    // บันทึกข้อความลงไฟล์
    try {
      const allMessages = JSON.parse(fs.readFileSync(MESSAGES_FILE, 'utf8'));
      
      if (!allMessages[roomId]) {
        allMessages[roomId] = [];
      }
      
      allMessages[roomId].push(message);
      
      // เก็บแค่ 100 ข้อความล่าสุดต่อห้อง
      if (allMessages[roomId].length > 100) {
        allMessages[roomId].shift();
      }
      
      fs.writeFileSync(MESSAGES_FILE, JSON.stringify(allMessages, null, 2));
      
      // ส่งข้อความไปยังทุกคนในห้องเดียวกัน
      io.to(roomId).emit('chat message', message);
    } catch (error) {
      console.error('Error saving message:', error);
    }
  });

  // เมื่อผู้ใช้กำลังพิมพ์
  socket.on('typing', (username) => {
    if (socket.currentRoom) {
      socket.to(socket.currentRoom).emit('typing', username);
    }
  });

  // เมื่อผู้ใช้หยุดพิมพ์
  socket.on('stop typing', () => {
    if (socket.currentRoom) {
      socket.to(socket.currentRoom).emit('stop typing');
    }
  });

  // เมื่อผู้ใช้ออกจากห้อง
  socket.on('leave room', () => {
    if (socket.currentRoom) {
      socket.leave(socket.currentRoom);
      
      // ลบสมาชิกออกจากห้อง
      try {
        const rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
        const room = rooms.find(r => r.id === socket.currentRoom);
        
        if (room && room.members) {
          room.members = room.members.filter(m => m.socketId !== socket.id);
          fs.writeFileSync(ROOMS_FILE, JSON.stringify(rooms, null, 2));
        }
      } catch (error) {
        console.error('Error removing member from room:', error);
      }

      // ไม่แจ้งเตือนเมื่อออกจากห้อง (ถูกลบออก)
      
      socket.currentRoom = null;
    }
  });

  // เมื่อผู้ใช้ disconnect
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    
    // ลบสมาชิกออกจากห้อง
    if (socket.currentRoom) {
      try {
        const rooms = JSON.parse(fs.readFileSync(ROOMS_FILE, 'utf8'));
        const room = rooms.find(r => r.id === socket.currentRoom);
        
        if (room && room.members) {
          room.members = room.members.filter(m => m.socketId !== socket.id);
          fs.writeFileSync(ROOMS_FILE, JSON.stringify(rooms, null, 2));
        }
      } catch (error) {
        console.error('Error removing member from room:', error);
      }

      // ไม่แจ้งเตือนเมื่อ disconnect (ถูกลบออก)
    }
  });
});

// เริ่มต้น server
http.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
