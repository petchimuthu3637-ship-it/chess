/**
 * Premium Chess - Main Game Logic
 * Handles chess game mechanics using chess.js library
 */

// Game state
let game = null;
let selectedSquare = null;
let boardElement = null;
let soundEnabled = true;
let gameMode = 'local';
let roomCode = null;
let userId = null;
let username = null;
let botDifficulty = 'medium';
let pendingPromotion = null;

// Piece Unicode symbols
const PIECES = {
    'K': '♔', 'Q': '♕', 'R': '♖', 'B': '♗', 'N': '♘', 'P': '♙',
    'k': '♚', 'q': '♛', 'r': '♜', 'b': '♝', 'n': '♞', 'p': '♟'
};

// Initialize game when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeGame();
});

/**
 * Initialize the chess game
 */
function initializeGame() {
    // Get game data from HTML
    const gameData = document.getElementById('gameData');
    if (gameData) {
        gameMode = gameData.dataset.mode;
        userId = gameData.dataset.userId;
        username = gameData.dataset.username;
        roomCode = gameData.dataset.roomCode || null;
        botDifficulty = gameData.dataset.botDifficulty || 'medium';
    }

    // Initialize chess.js game
    game = new Chess();
    
    // Get board element
    boardElement = document.getElementById('chessBoard');
    
    // Render initial board
    renderBoard();
    
    // Update game info
    updateGameInfo();
    
    // Set up event listeners
    setupEventListeners();
    
    // If online mode, connect to socket
    if (gameMode === 'online' && roomCode) {
        if (typeof connectSocket === 'function') {
            connectSocket();
        }
    }
}

/**
 * Render the chess board
 */
function renderBoard() {
    if (!boardElement) return;
    
    boardElement.innerHTML = '';
    
    const board = game.board();
    const lastMove = game.history({ verbose: true }).pop();
    
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const square = document.createElement('div');
            const squareName = String.fromCharCode(97 + col) + (8 - row);
            const piece = board[row][col];
            
            // Set square color
            const isLight = (row + col) % 2 === 0;
            square.className = `square ${isLight ? 'light' : 'dark'}`;
            square.dataset.square = squareName;
            
            // Add piece if present
            if (piece) {
                const pieceElement = document.createElement('span');
                pieceElement.className = 'piece';
                pieceElement.textContent = PIECES[piece.type] || '';
                pieceElement.dataset.piece = piece.type;
                pieceElement.dataset.color = piece.color;
                square.appendChild(pieceElement);
            }
            
            // Highlight last move
            if (lastMove && (lastMove.from === squareName || lastMove.to === squareName)) {
                square.classList.add('last-move');
            }
            
            // Highlight selected square
            if (selectedSquare === squareName) {
                square.classList.add('selected');
            }
            
            // Highlight king in check
            if (piece && piece.type === 'k' && piece.color === game.turn() && game.in_check()) {
                square.classList.add('check');
            }
            
            // Show valid moves if piece selected
            if (selectedSquare) {
                const moves = game.moves({ square: selectedSquare, verbose: true });
                const validMove = moves.find(m => m.to === squareName);
                if (validMove) {
                    if (piece) {
                        square.classList.add('valid-capture');
                    } else {
                        square.classList.add('valid-move');
                    }
                }
            }
            
            // Add click event
            square.addEventListener('click', () => handleSquareClick(squareName));
            
            boardElement.appendChild(square);
        }
    }
}

/**
 * Handle square click
 */
function handleSquareClick(squareName) {
    // If waiting for promotion, ignore clicks
    if (pendingPromotion) return;
    
    // If no piece selected, try to select one
    if (!selectedSquare) {
        const piece = game.get(squareName);
        if (piece && piece.color === game.turn()) {
            // In online mode, only allow selecting own pieces
            if (gameMode === 'online') {
                const isWhite = game.turn() === 'w';
                const isMyTurn = (isWhite && isWhitePlayer()) || (!isWhite && isBlackPlayer());
                if (!isMyTurn) return;
            }
            selectedSquare = squareName;
            renderBoard();
            playSound('select');
        }
        return;
    }
    
    // If same square clicked, deselect
    if (selectedSquare === squareName) {
        selectedSquare = null;
        renderBoard();
        return;
    }
    
    // Try to make move
    const moves = game.moves({ square: selectedSquare, verbose: true });
    const move = moves.find(m => m.to === squareName);
    
    if (move) {
        // Check for pawn promotion
        if (move.flags.includes('p')) {
            pendingPromotion = { from: selectedSquare, to: squareName };
            showPromotionModal();
            return;
        }
        
        // Make the move
        makeMove(selectedSquare, squareName);
    } else {
        // If clicking on another own piece, select it
        const piece = game.get(squareName);
        if (piece && piece.color === game.turn()) {
            if (gameMode === 'online') {
                const isWhite = game.turn() === 'w';
                const isMyTurn = (isWhite && isWhitePlayer()) || (!isWhite && isBlackPlayer());
                if (!isMyTurn) return;
            }
            selectedSquare = squareName;
            renderBoard();
            playSound('select');
        } else {
            selectedSquare = null;
            renderBoard();
        }
    }
}

/**
 * Make a move
 */
function makeMove(from, to, promotion = 'q') {
    const move = game.move({
        from: from,
        to: to,
        promotion: promotion
    });
    
    if (move) {
        selectedSquare = null;
        
        // Play sound
        if (move.flags.includes('c')) {
            playSound('capture');
        } else {
            playSound('move');
        }
        
        // Update board
        renderBoard();
        updateGameInfo();
        updateMoveHistory();
        updateCapturedPieces();
        
        // Check for game end
        if (game.game_over()) {
            handleGameOver();
        } else {
            // If in check, play check sound
            if (game.in_check()) {
                playSound('check');
            }
            
            // If bot mode, trigger bot move
            if (gameMode === 'bot' && game.turn() === 'b') {
                setTimeout(() => {
                    if (typeof makeBotMove === 'function') {
                        makeBotMove();
                    }
                }, 500);
            }
            
            // If online mode, send move to server
            if (gameMode === 'online') {
                if (typeof sendMove === 'function') {
                    sendMove(move.san, game.fen());
                }
            }
        }
    }
}

/**
 * Show promotion modal
 */
function showPromotionModal() {
    const modal = document.getElementById('promotionModal');
    modal.style.display = 'flex';
    
    const buttons = modal.querySelectorAll('.promotion-btn');
    buttons.forEach(btn => {
        btn.addEventListener('click', () => {
            const piece = btn.dataset.piece;
            modal.style.display = 'none';
            
            if (pendingPromotion) {
                makeMove(pendingPromotion.from, pendingPromotion.to, piece);
                pendingPromotion = null;
            }
        });
    });
}

/**
 * Update game info display
 */
function updateGameInfo() {
    const turnElement = document.getElementById('currentTurn');
    const statusElement = document.getElementById('gameStatus');
    const turnIndicator = document.getElementById('turnIndicator');
    
    if (turnElement) {
        turnElement.textContent = game.turn() === 'w' ? 'White' : 'Black';
    }
    
    if (turnIndicator) {
        const isWhiteTurn = game.turn() === 'w';
        turnIndicator.textContent = isWhiteTurn ? 'White' : 'Black';
        turnIndicator.className = 'turn-indicator-value ' + (isWhiteTurn ? 'white-turn' : 'black-turn');
    }
    
    if (statusElement) {
        if (game.game_over()) {
            if (game.in_checkmate()) {
                statusElement.textContent = 'Checkmate!';
            } else if (game.in_draw()) {
                statusElement.textContent = 'Draw';
            } else if (game.in_stalemate()) {
                statusElement.textContent = 'Stalemate';
            } else if (game.in_threefold_repetition()) {
                statusElement.textContent = 'Threefold Repetition';
            } else {
                statusElement.textContent = 'Game Over';
            }
        } else if (game.in_check()) {
            statusElement.textContent = 'Check!';
        } else {
            statusElement.textContent = 'In Progress';
        }
    }
}

/**
 * Update move history
 */
function updateMoveHistory() {
    const historyElement = document.getElementById('moveHistory');
    if (!historyElement) return;
    
    const history = game.history();
    
    if (history.length === 0) {
        historyElement.innerHTML = '<p class="no-moves">No moves yet</p>';
        return;
    }
    
    let html = '';
    for (let i = 0; i < history.length; i += 2) {
        const moveNumber = Math.floor(i / 2) + 1;
        const whiteMove = history[i] || '';
        const blackMove = history[i + 1] || '';
        
        html += `
            <div class="move-entry">
                <span class="move-number">${moveNumber}.</span>
                <span class="move-white">${whiteMove}</span>
                <span class="move-black">${blackMove}</span>
            </div>
        `;
    }
    
    historyElement.innerHTML = html;
    historyElement.scrollTop = historyElement.scrollHeight;
}

/**
 * Update captured pieces display
 */
function updateCapturedPieces() {
    const whiteCaptured = document.getElementById('whiteCaptured');
    const blackCaptured = document.getElementById('blackCaptured');
    
    if (!whiteCaptured || !blackCaptured) return;
    
    // Get captured pieces
    const history = game.history({ verbose: true });
    const capturedByWhite = [];
    const capturedByBlack = [];
    
    history.forEach(move => {
        if (move.captured) {
            if (move.color === 'w') {
                capturedByWhite.push(move.captured);
            } else {
                capturedByBlack.push(move.captured);
            }
        }
    });
    
    // Display captured pieces
    whiteCaptured.innerHTML = capturedByWhite.map(p => `<span class="piece">${PIECES[p]}</span>`).join('');
    blackCaptured.innerHTML = capturedByBlack.map(p => `<span class="piece">${PIECES[p]}</span>`).join('');
}

/**
 * Handle game over
 */
function handleGameOver() {
    const modal = document.getElementById('gameOverModal');
    const title = document.getElementById('gameOverTitle');
    const message = document.getElementById('gameOverMessage');
    
    let result = 'draw';
    let winner = 'Draw';
    
    if (game.in_checkmate()) {
        result = game.turn() === 'w' ? 'black' : 'white';
        winner = result === 'white' ? 'White' : 'Black';
        title.textContent = 'Checkmate!';
        message.textContent = `${winner} wins the game!`;
        playSound('checkmate');
    } else if (game.in_draw()) {
        title.textContent = 'Draw!';
        message.textContent = 'The game is a draw.';
    } else if (game.in_stalemate()) {
        title.textContent = 'Stalemate!';
        message.textContent = 'The game is a stalemate.';
    } else {
        title.textContent = 'Game Over';
        message.textContent = 'The game has ended.';
    }
    
    modal.style.display = 'flex';
    
    // If online mode, send game over to server
    if (gameMode === 'online') {
        if (typeof sendGameOver === 'function') {
            sendGameOver(result, game.history());
        }
    }
}

/**
 * Reset the game
 */
function resetGame() {
    game.reset();
    selectedSquare = null;
    pendingPromotion = null;
    
    // Close modals
    document.getElementById('gameOverModal').style.display = 'none';
    
    // Re-render
    renderBoard();
    updateGameInfo();
    updateMoveHistory();
    updateCapturedPieces();
    
    // If bot mode and it's black's turn, make bot move
    if (gameMode === 'bot' && game.turn() === 'b') {
        setTimeout(() => {
            if (typeof makeBotMove === 'function') {
                makeBotMove();
            }
        }, 500);
    }
}

/**
 * Undo last move (local games only)
 */
function undoMove() {
    if (gameMode !== 'local') return;
    
    game.undo();
    selectedSquare = null;
    
    renderBoard();
    updateGameInfo();
    updateMoveHistory();
    updateCapturedPieces();
}

/**
 * Go back to home
 */
function goHome() {
    window.location.href = '/';
}

/**
 * Check if current player is white in online mode
 */
function isWhitePlayer() {
    // This would be determined by the server
    // For now, assume first player is white
    return true;
}

/**
 * Check if current player is black in online mode
 */
function isBlackPlayer() {
    return !isWhitePlayer();
}

/**
 * Toggle sound
 */
function toggleSound() {
    soundEnabled = !soundEnabled;
    const icon = document.getElementById('soundIcon');
    if (icon) {
        icon.textContent = soundEnabled ? '🔊' : '🔇';
    }
}

/**
 * Play sound effect
 */
function playSound(type) {
    if (!soundEnabled) return;
    
    const audio = new Audio(`/static/audio/${type}.mp3.mp3`);
    audio.volume = 0.5;
    audio.play().catch(e => console.log('Audio play failed:', e));
}

/**
 * Send chat message
 */
function sendChatMessage() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    if (gameMode === 'online' && typeof sendChat === 'function') {
        sendChat(message);
    }
    
    input.value = '';
}

/**
 * Set up event listeners
 */
function setupEventListeners() {
    // Chat input enter key
    const chatInput = document.getElementById('chatInput');
    if (chatInput) {
        chatInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                sendChatMessage();
            }
        });
    }
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            selectedSquare = null;
            renderBoard();
        }
        if (e.key === 'u' && e.ctrlKey && gameMode === 'local') {
            undoMove();
        }
        if (e.key === 'r' && e.ctrlKey) {
            resetGame();
        }
    });
}

/**
 * Receive move from opponent (online mode)
 */
function receiveMove(move, fen) {
    game.load(fen);
    selectedSquare = null;
    
    playSound('move');
    renderBoard();
    updateGameInfo();
    updateMoveHistory();
    updateCapturedPieces();
    
    if (game.in_check()) {
        playSound('check');
    }
    
    if (game.game_over()) {
        handleGameOver();
    }
}

/**
 * Receive chat message
 */
function receiveChatMessage(username, message, timestamp) {
    const chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;
    
    const messageElement = document.createElement('div');
    messageElement.className = 'chat-message';
    messageElement.innerHTML = `<strong>${username}</strong>: ${message}`;
    chatMessages.appendChild(messageElement);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}
