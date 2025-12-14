let socket;
let username;
let typingTimeout;

// DOM Elements
const loginScreen = document.getElementById('login-screen');
const chatContainer = document.getElementById('chat-container');
const usernameInput = document.getElementById('username-input');
const joinBtn = document.getElementById('join-btn');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const messagesDiv = document.getElementById('messages');
const usersList = document.getElementById('users-list');
const onlineCountSpan = document.getElementById('online-count');

// Join Chat
joinBtn.addEventListener('click', joinChat);
usernameInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') joinChat();
});

function joinChat() {
  const name = usernameInput.value.trim();
  if (name.length < 2) {
    alert('Please enter a name with at least 2 characters');
    return;
  }

  username = name;
  
  // Connect to server
  socket = io('http://localhost:3001');

  // Setup socket listeners
  setupSocketListeners();

  // Emit user join
  socket.emit('user_join', username);

  // Switch screens
  loginScreen.style.display = 'none';
  chatContainer.style.display = 'block';
  messageInput.focus();
}

// Setup Socket Event Listeners
function setupSocketListeners() {
  // Load existing messages
  socket.on('load_messages', (messages) => {
    messages.forEach(msg => displayMessage(msg));
    scrollToBottom();
  });

  // New message received
  socket.on('new_message', (message) => {
    displayMessage(message);
    scrollToBottom();
    playNotificationSound();
  });

  // User list update
  socket.on('user_list', (users) => {
    displayUsers(users);
    onlineCountSpan.textContent = users.length;
  });

  // User joined notification
  socket.on('user_joined', (data) => {
    displaySystemMessage(`${data.username} joined the chat 🎉`);
    scrollToBottom();
  });

  // User left notification
  socket.on('user_left', (data) => {
    displaySystemMessage(`${data.username} left the chat 👋`);
    scrollToBottom();
  });

  // Typing indicator
  socket.on('user_typing', (data) => {
    displayTypingIndicator(data.username, data.isTyping);
  });
}

// Send Message
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Typing indicator
messageInput.addEventListener('input', () => {
  socket.emit('typing', true);
  
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    socket.emit('typing', false);
  }, 1000);
});

function sendMessage() {
  const text = messageInput.value.trim();
  if (text.length === 0) return;

  socket.emit('send_message', { text });
  messageInput.value = '';
  socket.emit('typing', false);
}

// Display Functions
function displayMessage(message) {
  const messageDiv = document.createElement('div');
  messageDiv.className = 'message';
  
  const avatar = message.username.charAt(0).toUpperCase();
  const time = formatTime(message.timestamp);
  
  messageDiv.innerHTML = `
    <div class="message-header">
      <div class="message-avatar" style="background: ${message.color}">
        ${avatar}
      </div>
      <span class="message-username" style="color: ${message.color}">
        ${escapeHtml(message.username)}
      </span>
      <span class="message-time">${time}</span>
    </div>
    <div class="message-text">${escapeHtml(message.text)}</div>
  `;
  
  messagesDiv.appendChild(messageDiv);
}

function displaySystemMessage(text) {
  const systemDiv = document.createElement('div');
  systemDiv.className = 'system-message';
  systemDiv.textContent = text;
  messagesDiv.appendChild(systemDiv);
}

function displayUsers(users) {
  usersList.innerHTML = '';
  users.forEach(user => {
    const userDiv = document.createElement('div');
    userDiv.className = 'user-item';
    
    const avatar = user.username.charAt(0).toUpperCase();
    
    userDiv.innerHTML = `
      <div class="user-avatar" style="background: ${user.color}">
        ${avatar}
      </div>
      <span>${escapeHtml(user.username)}</span>
    `;
    
    usersList.appendChild(userDiv);
  });
}

let typingIndicatorElement = null;

function displayTypingIndicator(username, isTyping) {
  if (isTyping) {
    if (!typingIndicatorElement) {
      typingIndicatorElement = document.createElement('div');
      typingIndicatorElement.className = 'typing-indicator';
      typingIndicatorElement.id = 'typing-indicator';
      messagesDiv.appendChild(typingIndicatorElement);
      scrollToBottom();
    }
    typingIndicatorElement.textContent = `${username} is typing...`;
  } else {
    if (typingIndicatorElement) {
      typingIndicatorElement.remove();
      typingIndicatorElement = null;
    }
  }
}

// Utility Functions
function formatTime(timestamp) {
  const date = new Date(timestamp);
  const hours = date.getHours().toString().padStart(2, '0');
  const minutes = date.getMinutes().toString().padStart(2, '0');
  return `${hours}:${minutes}`;
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

function scrollToBottom() {
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

function playNotificationSound() {
  // Create a subtle notification sound using Web Audio API
  const audioContext = new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioContext.createOscillator();
  const gainNode = audioContext.createGain();
  
  oscillator.connect(gainNode);
  gainNode.connect(audioContext.destination);
  
  oscillator.frequency.value = 800;
  oscillator.type = 'sine';
  
  gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.1);
  
  oscillator.start(audioContext.currentTime);
  oscillator.stop(audioContext.currentTime + 0.1);
}

// Focus username input on load
usernameInput.focus();
