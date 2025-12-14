const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.static(__dirname));

const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

const users = new Map();
const messages = [];
const bots = new Map();

// Bot configurations
const botConfigs = [
  {
    name: 'Alice',
    color: '#FF6B6B',
    personality: 'friendly',
    responses: [
      'That\'s awesome! 😊',
      'I totally agree with you!',
      'Interesting point! Tell me more.',
      'Haha, that\'s funny! 😄',
      'Great to chat with you!'
    ]
  },
  {
    name: 'Bob',
    color: '#4ECDC4',
    personality: 'enthusiastic',
    responses: [
      'Wow, that\'s amazing! 🚀',
      'I love this conversation!',
      'You\'re absolutely right!',
      'This is so cool! 🎉',
      'Keep it up, friend!'
    ]
  },
  {
    name: 'Charlie',
    color: '#FFA07A',
    personality: 'thoughtful',
    responses: [
      'Hmm, that\'s a good question 🤔',
      'I see what you mean.',
      'That makes a lot of sense.',
      'Very insightful!',
      'I hadn\'t thought of it that way.'
    ]
  },
  {
    name: 'Diana',
    color: '#BB8FCE',
    personality: 'supportive',
    responses: [
      'You\'re doing great! 💪',
      'I believe in you!',
      'That\'s a wonderful idea! ✨',
      'You\'ve got this!',
      'I\'m here if you need anything!'
    ]
  }
];

// Initialize bots
function initializeBots() {
  botConfigs.forEach((botConfig, index) => {
    const botId = `bot_${index}`;
    bots.set(botId, {
      id: botId,
      username: botConfig.name,
      color: botConfig.color,
      personality: botConfig.personality,
      responses: botConfig.responses,
      joinedAt: Date.now()
    });
  });
  
  // Add bots to users map
  bots.forEach((bot) => {
    users.set(bot.id, bot);
  });
  
  console.log(`🤖 ${bots.size} bots initialized`);
}

// Bot response logic
function getBotResponse(bot, userMessage) {
  const responses = bot.responses;
  const randomIndex = Math.floor(Math.random() * responses.length);
  return responses[randomIndex];
}

// Make bots respond to messages
function triggerBotResponses(userMessage, userSocketId) {
  const botsArray = Array.from(bots.values());
  
  // Randomly select 1-2 bots to respond
  const numResponders = Math.floor(Math.random() * 2) + 1;
  const shuffledBots = botsArray.sort(() => 0.5 - Math.random());
  const respondingBots = shuffledBots.slice(0, numResponders);
  
  respondingBots.forEach((bot, index) => {
    setTimeout(() => {
      // Show typing indicator
      io.emit('user_typing', {
        username: bot.username,
        isTyping: true
      });
      
      setTimeout(() => {
        // Stop typing
        io.emit('user_typing', {
          username: bot.username,
          isTyping: false
        });
        
        // Send bot message
        const botMessage = {
          id: Date.now() + index,
          username: bot.username,
          color: bot.color,
          text: getBotResponse(bot, userMessage),
          timestamp: Date.now()
        };
        
        messages.push(botMessage);
        
        if (messages.length > 100) {
          messages.shift();
        }
        
        io.emit('new_message', botMessage);
      }, 1500 + Math.random() * 1000); // Typing for 1.5-2.5 seconds
    }, index * 3000 + Math.random() * 2000); // Stagger responses
  });
}

io.on('connection', (socket) => {
  console.log('New user connected:', socket.id);

  // User joins
  socket.on('user_join', (username) => {
    users.set(socket.id, {
      id: socket.id,
      username: username,
      color: generateRandomColor(),
      joinedAt: Date.now()
    });
    
    // Send existing messages to new user
    socket.emit('load_messages', messages);
    
    // Broadcast user list to all clients
    io.emit('user_list', Array.from(users.values()));
    
    // Notify others
    socket.broadcast.emit('user_joined', {
      username: username,
      timestamp: Date.now()
    });
  });

  // Handle new message
  socket.on('send_message', (data) => {
    const user = users.get(socket.id);
    if (user) {
      const message = {
        id: Date.now(),
        username: user.username,
        color: user.color,
        text: data.text,
        timestamp: Date.now()
      };
      
      messages.push(message);
      
      // Keep only last 100 messages
      if (messages.length > 100) {
        messages.shift();
      }
      
      io.emit('new_message', message);
      
      // Trigger bot responses (only for real users, not bots)
      if (!socket.id.startsWith('bot_')) {
        triggerBotResponses(message.text, socket.id);
      }
    }
  });

  // Typing indicator
  socket.on('typing', (isTyping) => {
    const user = users.get(socket.id);
    if (user) {
      socket.broadcast.emit('user_typing', {
        username: user.username,
        isTyping: isTyping
      });
    }
  });

  // Disconnect
  socket.on('disconnect', () => {
    const user = users.get(socket.id);
    if (user) {
      users.delete(socket.id);
      io.emit('user_list', Array.from(users.values()));
      io.emit('user_left', {
        username: user.username,
        timestamp: Date.now()
      });
    }
    console.log('User disconnected:', socket.id);
  });
});

function generateRandomColor() {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', 
    '#98D8C8', '#F7DC6F', '#BB8FCE', '#85C1E2',
    '#F8B739', '#52B788', '#E63946', '#06FFA5'
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}

const PORT = process.env.PORT || 3001;

// Initialize bots when server starts
initializeBots();

server.listen(PORT, () => {
  console.log('\n🚀 Server running successfully!');
  console.log(`👥 ${bots.size} bots are ready to chat!`);
  console.log('\n📱 Open your chat app at:');
  console.log(`   \x1b[36m\x1b[4mhttp://localhost:${PORT}\x1b[0m`);
  console.log('\n💡 Press Ctrl + C to stop the server\n');
});
