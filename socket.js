/**
 * Premium Chess - Socket.IO Multiplayer Handlers
 * Handles real-time multiplayer communication
 */

let socket = null;
let isConnected = false;

/**
 * Connect to Socket.IO server
 */
function connectSocket() {
    if (!roomCode) {
        console.error('No room code available');
        return;
    }

    // Initialize socket
    socket = io();

    // Connection events
    socket.on('connect', () => {
        isConnected = true;
        console.log('Connected to server');
        
        // Join the game room
        socket.emit('join_game_room', { room_code: roomCode });
    });

    socket.on('disconnect', () => {
        isConnected = false;
        console.log('Disconnected from server');
    });

    // Player joined event
    socket.on('player_joined', (data) => {
        console.log('Player joined:', data);
        addChatMessage('System', 'A player has joined the room', true);
    });

    // Player left event
    socket.on('player_left', (data) => {
        console.log('Player left:', data);
        addChatMessage('System', 'A player has left the room', true);
    });

    // Move made event
    socket.on('move_made', (data) => {
        console.log('Move received:', data);
        if (typeof receiveMove === 'function') {
            receiveMove(data.move, data.fen);
        }
    });

    // Game ended event
    socket.on('game_ended', (data) => {
        console.log('Game ended:', data);
        showGameOverModal(data.result, data.winner);
    });

    // Chat received event
    socket.on('chat_received', (data) => {
        console.log('Chat received:', data);
        addChatMessage(data.username, data.message, false, data.timestamp);
    });

    // Error handling
    socket.on('error', (error) => {
        console.error('Socket error:', error);
    });
}

/**
 * Send move to server
 */
function sendMove(move, fen) {
    if (!socket || !isConnected) {
        console.error('Socket not connected');
        return;
    }

    socket.emit('make_move', {
        room_code: roomCode,
        move: move,
        fen: fen
    });
}

/**
 * Send game over to server
 */
function sendGameOver(result, moves) {
    if (!socket || !isConnected) {
        console.error('Socket not connected');
        return;
    }

    socket.emit('game_over', {
        room_code: roomCode,
        result: result,
        moves: moves
    });
}

/**
 * Send chat message
 */
function sendChat(message) {
    if (!socket || !isConnected) {
        console.error('Socket not connected');
        return;
    }

    socket.emit('chat_message', {
        room_code: roomCode,
        message: message
    });

    // Add message to local chat
    addChatMessage(username, message, false);
}

/**
 * Add chat message to UI
 */
function addChatMessage(sender, message, isSystem = false, timestamp = null) {
    const chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;

    const messageElement = document.createElement('div');
    
    if (isSystem) {
        messageElement.className = 'chat-message chat-system';
        messageElement.textContent = message;
    } else {
        messageElement.className = 'chat-message';
        const time = timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        messageElement.innerHTML = `<span class="chat-time">[${time}]</span> <strong>${sender}:</strong> ${message}`;
    }

    chatMessages.appendChild(messageElement);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

/**
 * Show game over modal
 */
function showGameOverModal(result, winner) {
    const modal = document.getElementById('gameOverModal');
    const title = document.getElementById('gameOverTitle');
    const message = document.getElementById('gameOverMessage');

    if (result === 'draw') {
        title.textContent = 'Draw!';
        message.textContent = 'The game ended in a draw.';
    } else {
        title.textContent = 'Game Over';
        message.textContent = `${winner} wins the game!`;
    }

    modal.style.display = 'flex';
}

/**
 * Disconnect from socket
 */
function disconnectSocket() {
    if (socket) {
        socket.emit('leave_game_room', { room_code: roomCode });
        socket.disconnect();
        socket = null;
        isConnected = false;
    }
}

/**
 * Check if connected to socket
 */
function isSocketConnected() {
    return isConnected;
}

// Disconnect when leaving the page
window.addEventListener('beforeunload', () => {
    disconnectSocket();
});
