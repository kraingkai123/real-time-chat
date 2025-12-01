// เชื่อมต่อกับ Socket.IO
const socket = io();

// DOM Elements
const usernameModal = document.getElementById('username-modal');
const usernameInput = document.getElementById('username-input');
const usernameSubmit = document.getElementById('username-submit');
const usernameDisplay = document.getElementById('username-display');
const roomList = document.getElementById('room-list');
const roomsContainer = document.getElementById('rooms-container');
const createRoomBtn = document.getElementById('create-room-btn');
const createRoomModal = document.getElementById('create-room-modal');
const roomNameInput = document.getElementById('room-name-input');
const roomSubmit = document.getElementById('room-submit');
const roomCancel = document.getElementById('room-cancel');
const searchRoomBtn = document.getElementById('search-room-btn');
const searchRoomModal = document.getElementById('search-room-modal');
const searchInput = document.getElementById('search-input');
const searchResults = document.getElementById('search-results');
const searchCancel = document.getElementById('search-cancel');
const chatArea = document.getElementById('chat-area');
const chatMessages = document.getElementById('chat-messages');
const messageInput = document.getElementById('message-input');
const sendButton = document.getElementById('send-button');
const typingIndicator = document.getElementById('typing-indicator');
const backToRoomsBtn = document.getElementById('back-to-rooms');

// ตัวแปรสำหรับเก็บข้อมูลผู้ใช้และห้อง
let currentUsername = '';
let currentRoomId = null;
let currentRoomName = '';
let typingTimer;

// ตัวแปรสำหรับเก็บจำนวนข้อความใหม่ของแต่ละห้อง
let unreadMessages = {}; // { roomId: count }

// โหลดข้อมูลจำนวนข้อความใหม่จาก localStorage
function loadUnreadMessages() {
  const stored = localStorage.getItem('unreadMessages');
  if (stored) {
    try {
      unreadMessages = JSON.parse(stored);
    } catch (e) {
      unreadMessages = {};
    }
  }
}

// บันทึกข้อมูลจำนวนข้อความใหม่ลง localStorage
function saveUnreadMessages() {
  localStorage.setItem('unreadMessages', JSON.stringify(unreadMessages));
}

// เมื่อโหลดหน้าเว็บ แสดง modal สำหรับใส่ชื่อ
window.addEventListener('load', () => {
  loadUnreadMessages();
  usernameInput.focus();
});

// จัดการการกดปุ่ม Enter ใน username input
usernameInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    setUsername();
  }
});

// จัดการการคลิกปุ่มยืนยันชื่อ
usernameSubmit.addEventListener('click', setUsername);

function setUsername() {
  const username = usernameInput.value.trim();
  
  if (username) {
    currentUsername = username;
    usernameDisplay.textContent = `👤 ${currentUsername}`;
    usernameModal.style.display = 'none';
    
    // ขออนุญาตแสดง notification
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
    
    // แสดงรายการห้อง
    showRoomList();
  } else {
    alert('กรุณาใส่ชื่อของคุณ');
  }
}

// แสดงรายการห้องของ user
async function showRoomList() {
  roomList.style.display = 'flex';
  chatArea.style.display = 'none';
  backToRoomsBtn.style.display = 'none';
  
  console.log('Showing room list. Unread messages:', unreadMessages);
  
  try {
    // ดึงเฉพาะห้องของ user นี้
    const response = await fetch(`/api/rooms/${encodeURIComponent(currentUsername)}`);
    const rooms = await response.json();
    
    roomsContainer.innerHTML = '';
    
    if (rooms.length === 0) {
      roomsContainer.innerHTML = '<p style="text-align: center; color: #999; padding: 40px;">คุณยังไม่มีห้องแชท<br>กดปุ่มด้านบนเพื่อสร้างห้องใหม่</p>';
    } else {
      rooms.forEach(room => {
        const roomCard = document.createElement('div');
        roomCard.className = 'room-card';
        roomCard.setAttribute('data-room-id', room.id);
        
        const createdDate = new Date(room.createdAt).toLocaleDateString('th-TH');
        const memberCount = room.members ? room.members.length : 0;
        const isOwner = room.createdBy === currentUsername;
        const unreadCount = unreadMessages[room.id] || 0;
        
        console.log(`Room ${room.name} (${room.id}): ${unreadCount} unread messages`);
        
        roomCard.innerHTML = `
          <h3>
            ${escapeHtml(room.name)} ${isOwner ? '⭐' : ''}
            ${unreadCount > 0 ? `<span class="notification-badge">${unreadCount}</span>` : ''}
          </h3>
          <p>👤 สร้างโดย: ${escapeHtml(room.createdBy)}</p>
          <p>👥 สมาชิก: ${memberCount} คน</p>
          <div class="room-meta">สร้างเมื่อ: ${createdDate}</div>
        `;
        
        roomCard.addEventListener('click', () => joinRoom(room.id, room.name));
        roomsContainer.appendChild(roomCard);
      });
    }
  } catch (error) {
    console.error('Error loading rooms:', error);
    alert('ไม่สามารถโหลดรายการห้องได้');
  }
}

// สร้างห้องใหม่
createRoomBtn.addEventListener('click', () => {
  createRoomModal.style.display = 'flex';
  roomNameInput.value = '';
  roomNameInput.focus();
});

roomCancel.addEventListener('click', () => {
  createRoomModal.style.display = 'none';
});

roomNameInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    createRoom();
  }
});

roomSubmit.addEventListener('click', createRoom);

async function createRoom() {
  const roomName = roomNameInput.value.trim();
  
  if (!roomName) {
    alert('กรุณาใส่ชื่อห้อง');
    return;
  }
  
  try {
    const response = await fetch('/api/rooms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        roomName: roomName,
        createdBy: currentUsername
      })
    });
    
    if (!response.ok) {
      const error = await response.json();
      alert(error.error || 'ไม่สามารถสร้างห้องได้');
      return;
    }
    
    const newRoom = await response.json();
    createRoomModal.style.display = 'none';
    
    // รีเฟรชรายการห้อง
    await showRoomList();
    
    // เข้าห้องที่สร้างทันที
    joinRoom(newRoom.id, newRoom.name);
  } catch (error) {
    console.error('Error creating room:', error);
    alert('ไม่สามารถสร้างห้องได้');
  }
}

// อัปเดต badge การแจ้งเตือนในรายการห้อง
function updateRoomBadge(roomId) {
  console.log('Updating badge for room:', roomId);
  const roomCard = document.querySelector(`.room-card[data-room-id="${roomId}"]`);
  console.log('Room card found:', roomCard);
  
  if (roomCard) {
    const h3 = roomCard.querySelector('h3');
    const existingBadge = h3.querySelector('.notification-badge');
    const unreadCount = unreadMessages[roomId] || 0;
    
    console.log('Unread count for room:', unreadCount);
    
    if (unreadCount > 0) {
      if (existingBadge) {
        existingBadge.textContent = unreadCount;
        console.log('Updated existing badge');
      } else {
        const badge = document.createElement('span');
        badge.className = 'notification-badge';
        badge.textContent = unreadCount;
        h3.appendChild(badge);
        console.log('Created new badge');
      }
    } else {
      if (existingBadge) {
        existingBadge.remove();
        console.log('Removed badge');
      }
    }
  } else {
    console.log('Room card not found in DOM - user might be in chat view');
  }
  
  // อัปเดตจำนวนรวมในปุ่มกลับ
  updateTotalUnreadBadge();
}

// อัปเดตจำนวนข้อความใหม่รวมทั้งหมด
function updateTotalUnreadBadge() {
  let total = 0;
  for (let roomId in unreadMessages) {
    total += unreadMessages[roomId];
  }
  
  console.log('Total unread messages:', total);
  
  // อัปเดต badge ในปุ่มกลับ
  const backBtn = document.getElementById('back-to-rooms');
  
  if (!backBtn) {
    console.log('Back button not found');
    return;
  }
  
  let badge = backBtn.querySelector('.notification-badge');
  
  if (total > 0) {
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'notification-badge';
      backBtn.appendChild(badge);
      console.log('Created total badge on back button');
    }
    badge.textContent = total;
    console.log('Updated total badge:', total);
  } else {
    if (badge) {
      badge.remove();
      console.log('Removed total badge');
    }
  }
}

// เข้าร่วมห้อง
function joinRoom(roomId, roomName) {
  currentRoomId = roomId;
  currentRoomName = roomName;
  
  // รีเซ็ตจำนวนข้อความใหม่ของห้องนี้
  unreadMessages[roomId] = 0;
  saveUnreadMessages();
  
  // ส่ง event เข้าร่วมห้อง
  socket.emit('join room', {
    roomId: roomId,
    username: currentUsername
  });
  
  // แสดงหน้าแชท
  roomList.style.display = 'none';
  chatArea.style.display = 'flex';
  backToRoomsBtn.style.display = 'block';
  
  // อัปเดต header
  document.querySelector('.chat-header h1').textContent = `💬 ${roomName}`;
  
  // เปิดใช้งาน input
  messageInput.disabled = false;
  sendButton.disabled = false;
  messageInput.focus();
  
  // ล้างข้อความเก่า
  chatMessages.innerHTML = '';
}

// กลับไปหน้ารายการห้อง
backToRoomsBtn.addEventListener('click', () => {
  if (currentRoomId) {
    socket.emit('leave room');
    currentRoomId = null;
    currentRoomName = '';
  }
  
  document.querySelector('.chat-header h1').textContent = '💬 Real-time Chat';
  messageInput.disabled = true;
  sendButton.disabled = true;
  
  showRoomList();
});

// ค้นหาห้อง
searchRoomBtn.addEventListener('click', () => {
  searchRoomModal.style.display = 'flex';
  searchInput.value = '';
  searchResults.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">กรอกคำค้นหาเพื่อค้นหาห้อง</p>';
  searchInput.focus();
});

searchCancel.addEventListener('click', () => {
  searchRoomModal.style.display = 'none';
});

// ค้นหาแบบ real-time
let searchTimeout;
searchInput.addEventListener('input', () => {
  clearTimeout(searchTimeout);
  
  const query = searchInput.value.trim().toLowerCase();
  
  if (!query) {
    searchResults.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">กรอกคำค้นหาเพื่อค้นหาห้อง</p>';
    return;
  }
  
  searchTimeout = setTimeout(async () => {
    try {
      const response = await fetch('/api/rooms');
      const allRooms = await response.json();
      
      // กรองห้องที่ค้นหา
      const filteredRooms = allRooms.filter(room => {
        const matchName = room.name.toLowerCase().includes(query);
        const matchCreator = room.createdBy.toLowerCase().includes(query);
        return matchName || matchCreator;
      });
      
      if (filteredRooms.length === 0) {
        searchResults.innerHTML = '<p style="text-align: center; color: #999; padding: 20px;">ไม่พบห้องที่ค้นหา</p>';
        return;
      }
      
      searchResults.innerHTML = '';
      
      filteredRooms.forEach(room => {
        const itemDiv = document.createElement('div');
        itemDiv.className = 'search-room-item';
        
        const createdDate = new Date(room.createdAt).toLocaleDateString('th-TH');
        const memberCount = room.members ? room.members.length : 0;
        const isOwner = room.createdBy === currentUsername;
        
        itemDiv.innerHTML = `
          <h4>${escapeHtml(room.name)} ${isOwner ? '⭐' : ''}</h4>
          <p>👤 สร้างโดย: ${escapeHtml(room.createdBy)}</p>
          <p>👥 สมาชิก: ${memberCount} คน | 📅 ${createdDate}</p>
          ${isOwner ? '<span class="badge">ห้องของคุณ</span>' : '<span class="badge">คลิกเพื่อเข้าร่วม</span>'}
        `;
        
        itemDiv.addEventListener('click', () => {
          searchRoomModal.style.display = 'none';
          joinRoom(room.id, room.name);
        });
        
        searchResults.appendChild(itemDiv);
      });
      
    } catch (error) {
      console.error('Error searching rooms:', error);
      searchResults.innerHTML = '<p style="text-align: center; color: red; padding: 20px;">เกิดข้อผิดพลาดในการค้นหา</p>';
    }
  }, 300);
});

// โหลดข้อความเก่า
socket.on('load messages', (messages) => {
  chatMessages.innerHTML = '';
  messages.forEach(message => {
    displayMessage(message);
  });
  scrollToBottom();
});

// รับข้อความใหม่
socket.on('chat message', (message) => {
  console.log('Received message:', message);
  console.log('Current room:', currentRoomId);
  console.log('Message room:', message.roomId);
  
  // ถ้าอยู่ในห้องที่ข้อความมา ให้แสดงข้อความ
  if (message.roomId === currentRoomId) {
    displayMessage(message);
    scrollToBottom();
  } else if (message.roomId) {
    // ถ้าไม่ได้อยู่ในห้องนั้นและมี roomId เพิ่มจำนวนข้อความใหม่
    console.log('Message from other room, adding to unread');
    
    if (!unreadMessages[message.roomId]) {
      unreadMessages[message.roomId] = 0;
    }
    unreadMessages[message.roomId]++;
    
    console.log('Unread messages:', unreadMessages);
    
    // บันทึกลง localStorage
    saveUnreadMessages();
    
    // อัปเดต badge ในรายการห้อง (ถ้ากำลังดูรายการห้องอยู่)
    updateRoomBadge(message.roomId);
    
    // เล่นเสียงแจ้งเตือน
    playNotificationSound();
    
    // แสดงการแจ้งเตือนในเบราว์เซอร์ (ถ้าได้รับอนุญาต)
    if (Notification.permission === 'granted') {
      new Notification('ข้อความใหม่', {
        body: `${message.username}: ${message.text}`,
        icon: '/favicon.ico',
        silent: true // ปิดเสียงของ notification เพราะใช้เสียงของเราเอง
      });
    }
  }
});

// ฟังก์ชันเล่นเสียงแจ้งเตือน
function playNotificationSound() {
  try {
    const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBTGH0fPTgjMGHm7A7+OZSA0PVqvn77BdGAg+ltryxHMnBSuBzvLaiTYIF2i67OahTBELTaXi8bllHAU2jtTyzoQwBSF0xe7dmUkOFFm06+ulUxEKRp/g8r1rIAQwh9Hz1IMzBh5uwO/jmEgMD1ar5+6vXBcIPJbb8sR0JwUqgc7y2Ik2CBdmuu3moUsSC02l4vG5ZRsENo7U8s6FMIU/de/emlcRDFGr5+6uWxYHO5XY8sR1KQUqgM3y2YY3ByB1w+/imkcMD1Kr5+6vXBcIOpTZ8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6sWBYHOZPX8sV0KQUmgM3y2YY3ByBz9NjgmkwXDk+r5O6s=');
    audio.volume = 0.3;
    audio.play().catch(e => console.log('Cannot play sound:', e));
  } catch (e) {
    console.log('Notification sound error:', e);
  }
}

// แสดงข้อความในหน้าจอ
function displayMessage(message) {
  const messageDiv = document.createElement('div');
  const isSent = message.socketId === socket.id;
  
  messageDiv.className = `message ${isSent ? 'sent' : 'received'}`;
  
  const timestamp = new Date(message.timestamp);
  const timeString = timestamp.toLocaleTimeString('th-TH', { 
    hour: '2-digit', 
    minute: '2-digit' 
  });
  
  messageDiv.innerHTML = `
    <div class="message-content">
      <div class="message-username">${isSent ? 'คุณ' : message.username}</div>
      <div class="message-bubble">${escapeHtml(message.text)}</div>
      <div class="message-time">${timeString}</div>
    </div>
  `;
  
  chatMessages.appendChild(messageDiv);
}

// ส่งข้อความ
function sendMessage() {
  const text = messageInput.value.trim();
  
  if (text && currentUsername) {
    socket.emit('chat message', {
      username: currentUsername,
      text: text
    });
    
    messageInput.value = '';
    socket.emit('stop typing');
  }
}

// จัดการการกดปุ่มส่ง
sendButton.addEventListener('click', sendMessage);

// จัดการการกด Enter
messageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// จัดการ typing indicator
messageInput.addEventListener('input', () => {
  if (!typingTimer) {
    socket.emit('typing', currentUsername);
  }
  
  clearTimeout(typingTimer);
  
  typingTimer = setTimeout(() => {
    socket.emit('stop typing');
    typingTimer = null;
  }, 1000);
});

// แสดง typing indicator
socket.on('typing', (username) => {
  typingIndicator.innerHTML = `<span>${username} กำลังพิมพ์...</span>`;
});

// ซ่อน typing indicator
socket.on('stop typing', () => {
  typingIndicator.innerHTML = '';
});

// เลื่อนลงไปข้างล่างสุด
function scrollToBottom() {
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

// ป้องกัน XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// จัดการเมื่อเชื่อมต่อสำเร็จ
socket.on('connect', () => {
  console.log('Connected to server');
});

// จัดการเมื่อการเชื่อมต่อขาด
socket.on('disconnect', () => {
  console.log('Disconnected from server');
  typingIndicator.innerHTML = '<span style="color: red;">การเชื่อมต่อขาดหาย กำลังพยายามเชื่อมต่ออีกครั้ง...</span>';
});

// จัดการเมื่อเชื่อมต่ออีกครั้ง
socket.on('reconnect', () => {
  console.log('Reconnected to server');
  typingIndicator.innerHTML = '';
  
  // เข้าห้องอีกครั้งถ้ามีห้องที่กำลังใช้งาน
  if (currentRoomId) {
    socket.emit('join room', {
      roomId: currentRoomId,
      username: currentUsername
    });
  }
});

// แจ้งเตือนเมื่อมีคนเข้าห้อง
socket.on('user joined', (data) => {
  const notification = document.createElement('div');
  notification.style.textAlign = 'center';
  notification.style.color = '#999';
  notification.style.fontSize = '13px';
  notification.style.padding = '10px';
  notification.style.fontStyle = 'italic';
  notification.textContent = `${data.username} เข้าร่วมห้องแชท`;
  chatMessages.appendChild(notification);
  scrollToBottom();
});

// ลบการแจ้งเตือนเมื่อมีคนออกจากห้อง (ไม่แสดงข้อความอีกต่อไป)
socket.on('user left', (data) => {
  // ไม่แสดงข้อความแจ้งเตือนเมื่อมีคนออกจากห้อง
});
