/**
 * Premium Chess - Bot System
 * Implements Minimax algorithm with Alpha-Beta pruning
 */

// Piece values for evaluation
const PIECE_VALUES = {
    'p': 100,  // Pawn
    'n': 320,  // Knight
    'b': 330,  // Bishop
    'r': 500,  // Rook
    'q': 900,  // Queen
    'k': 20000 // King
};

// Position bonus tables (simplified)
const PAWN_TABLE = [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5,  5, 10, 25, 25, 10,  5,  5],
    [0,  0,  0, 20, 20,  0,  0,  0],
    [5, -5,-10,  0,  0,-10, -5,  5],
    [5, 10, 10,-20,-20, 10, 10,  5],
    [0,  0,  0,  0,  0,  0,  0,  0]
];

const KNIGHT_TABLE = [
    [-50,-40,-30,-30,-30,-30,-40,-50],
    [-40,-20,  0,  0,  0,  0,-20,-40],
    [-30,  0, 10, 15, 15, 10,  0,-30],
    [-30,  5, 15, 20, 20, 15,  5,-30],
    [-30,  0, 15, 20, 20, 15,  0,-30],
    [-30,  5, 10, 15, 15, 10,  5,-30],
    [-40,-20,  0,  5,  5,  0,-20,-40],
    [-50,-40,-30,-30,-30,-30,-40,-50]
];

const BISHOP_TABLE = [
    [-20,-10,-10,-10,-10,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5, 10, 10,  5,  0,-10],
    [-10,  5,  5, 10, 10,  5,  5,-10],
    [-10,  0, 10, 10, 10, 10,  0,-10],
    [-10, 10, 10, 10, 10, 10, 10,-10],
    [-10,  5,  0,  0,  0,  0,  5,-10],
    [-20,-10,-10,-10,-10,-10,-10,-20]
];

const ROOK_TABLE = [
    [0,  0,  0,  0,  0,  0,  0,  0],
    [5, 10, 10, 10, 10, 10, 10,  5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [-5,  0,  0,  0,  0,  0,  0, -5],
    [0,  0,  0,  5,  5,  0,  0,  0]
];

const QUEEN_TABLE = [
    [-20,-10,-10, -5, -5,-10,-10,-20],
    [-10,  0,  0,  0,  0,  0,  0,-10],
    [-10,  0,  5,  5,  5,  5,  0,-10],
    [-5,  0,  5,  5,  5,  5,  0, -5],
    [0,  0,  5,  5,  5,  5,  0, -5],
    [-10,  5,  5,  5,  5,  5,  0,-10],
    [-10,  0,  5,  0,  0,  0,  0,-10],
    [-20,-10,-10, -5, -5,-10,-10,-20]
];

const KING_TABLE = [
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-30,-40,-40,-50,-50,-40,-40,-30],
    [-20,-30,-30,-40,-40,-30,-30,-20],
    [-10,-20,-20,-20,-20,-20,-20,-10],
    [20, 20,  0,  0,  0,  0, 20, 20],
    [20, 30, 10,  0,  0, 10, 30, 20]
];

// Difficulty settings
const DIFFICULTY_SETTINGS = {
    'easy': { depth: 1, randomness: 0.3 },
    'medium': { depth: 2, randomness: 0.15 },
    'hard': { depth: 3, randomness: 0.05 },
    'expert': { depth: 4, randomness: 0 }
};

/**
 * Make bot move based on difficulty
 */
function makeBotMove() {
    if (!game || game.game_over()) return;
    
    const difficulty = botDifficulty || 'medium';
    const settings = DIFFICULTY_SETTINGS[difficulty];
    
    // Get all possible moves
    const moves = game.moves({ verbose: true });
    
    if (moves.length === 0) return;
    
    // Add randomness for lower difficulties
    if (Math.random() < settings.randomness) {
        const randomMove = moves[Math.floor(Math.random() * moves.length)];
        game.move(randomMove);
        return;
    }
    
    // Use minimax to find best move
    let bestMove = null;
    let bestValue = -Infinity;
    
    for (const move of moves) {
        game.move(move);
        const value = minimax(settings.depth - 1, -Infinity, Infinity, false);
        game.undo();
        
        if (value > bestValue) {
            bestValue = value;
            bestMove = move;
        }
    }
    
    if (bestMove) {
        game.move(bestMove);
        
        // Update the game display
        if (typeof renderBoard === 'function') {
            renderBoard();
        }
        if (typeof updateGameInfo === 'function') {
            updateGameInfo();
        }
        if (typeof updateMoveHistory === 'function') {
            updateMoveHistory();
        }
        if (typeof updateCapturedPieces === 'function') {
            updateCapturedPieces();
        }
        
        // Play sound
        if (typeof playSound === 'function') {
            if (bestMove.flags.includes('c')) {
                playSound('capture');
            } else {
                playSound('move');
            }
            
            if (game.in_check()) {
                playSound('check');
            }
        }
        
        // Check for game over
        if (game.game_over() && typeof handleGameOver === 'function') {
            handleGameOver();
        }
    }
}

/**
 * Minimax algorithm with Alpha-Beta pruning
 */
function minimax(depth, alpha, beta, isMaximizing) {
    if (depth === 0 || game.game_over()) {
        return evaluateBoard();
    }
    
    const moves = game.moves({ verbose: true });
    
    if (isMaximizing) {
        let maxEval = -Infinity;
        
        for (const move of moves) {
            game.move(move);
            const evalScore = minimax(depth - 1, alpha, beta, false);
            game.undo();
            
            maxEval = Math.max(maxEval, evalScore);
            alpha = Math.max(alpha, evalScore);
            
            if (beta <= alpha) {
                break;
            }
        }
        
        return maxEval;
    } else {
        let minEval = Infinity;
        
        for (const move of moves) {
            game.move(move);
            const evalScore = minimax(depth - 1, alpha, beta, true);
            game.undo();
            
            minEval = Math.min(minEval, evalScore);
            beta = Math.min(beta, evalScore);
            
            if (beta <= alpha) {
                break;
            }
        }
        
        return minEval;
    }
}

/**
 * Evaluate the current board position
 */
function evaluateBoard() {
    let score = 0;
    const board = game.board();
    
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const piece = board[row][col];
            if (piece) {
                const value = PIECE_VALUES[piece.type];
                const positionBonus = getPositionBonus(piece.type, piece.color, row, col);
                
                if (piece.color === 'b') {
                    score += value + positionBonus;
                } else {
                    score -= value + positionBonus;
                }
            }
        }
    }
    
    return score;
}

/**
 * Get position bonus for a piece
 */
function getPositionBonus(pieceType, color, row, col) {
    let table;
    
    switch (pieceType) {
        case 'p':
            table = PAWN_TABLE;
            break;
        case 'n':
            table = KNIGHT_TABLE;
            break;
        case 'b':
            table = BISHOP_TABLE;
            break;
        case 'r':
            table = ROOK_TABLE;
            break;
        case 'q':
            table = QUEEN_TABLE;
            break;
        case 'k':
            table = KING_TABLE;
            break;
        default:
            return 0;
    }
    
    // Flip table for black pieces
    if (color === 'b') {
        row = 7 - row;
    }
    
    return table[row][col];
}

/**
 * Order moves for better alpha-beta pruning
 */
function orderMoves(moves) {
    // Prioritize captures and checks
    return moves.sort((a, b) => {
        const aCapture = a.flags.includes('c') ? 1 : 0;
        const bCapture = b.flags.includes('c') ? 1 : 0;
        return bCapture - aCapture;
    });
}

/**
 * Quiescence search to avoid horizon effect
 */
function quiescence(alpha, beta, isMaximizing) {
    const standPat = evaluateBoard();
    
    if (isMaximizing) {
        if (standPat >= beta) {
            return beta;
        }
        if (standPat > alpha) {
            alpha = standPat;
        }
    } else {
        if (standPat <= alpha) {
            return alpha;
        }
        if (standPat < beta) {
            beta = standPat;
        }
    }
    
    const moves = game.moves({ verbose: true }).filter(m => m.flags.includes('c'));
    
    if (moves.length === 0) {
        return standPat;
    }
    
    if (isMaximizing) {
        for (const move of moves) {
            game.move(move);
            const score = quiescence(alpha, beta, false);
            game.undo();
            
            if (score >= beta) {
                return beta;
            }
            if (score > alpha) {
                alpha = score;
            }
        }
        return alpha;
    } else {
        for (const move of moves) {
            game.move(move);
            const score = quiescence(alpha, beta, true);
            game.undo();
            
            if (score <= alpha) {
                return alpha;
            }
            if (score < beta) {
                beta = score;
            }
        }
        return beta;
    }
}

/**
 * Enhanced minimax with quiescence search
 */
function minimaxWithQuiescence(depth, alpha, beta, isMaximizing) {
    if (depth === 0) {
        return quiescence(alpha, beta, isMaximizing);
    }
    
    if (game.game_over()) {
        if (game.in_checkmate()) {
            return isMaximizing ? -Infinity : Infinity;
        }
        return 0; // Draw
    }
    
    const moves = orderMoves(game.moves({ verbose: true }));
    
    if (isMaximizing) {
        let maxEval = -Infinity;
        
        for (const move of moves) {
            game.move(move);
            const evalScore = minimaxWithQuiescence(depth - 1, alpha, beta, false);
            game.undo();
            
            maxEval = Math.max(maxEval, evalScore);
            alpha = Math.max(alpha, evalScore);
            
            if (beta <= alpha) {
                break;
            }
        }
        
        return maxEval;
    } else {
        let minEval = Infinity;
        
        for (const move of moves) {
            game.move(move);
            const evalScore = minimaxWithQuiescence(depth - 1, alpha, beta, true);
            game.undo();
            
            minEval = Math.min(minEval, evalScore);
            beta = Math.min(beta, evalScore);
            
            if (beta <= alpha) {
                break;
            }
        }
        
        return minEval;
    }
}

/**
 * Get best move using enhanced minimax (for expert mode)
 */
function getBestMoveEnhanced(depth) {
    const moves = orderMoves(game.moves({ verbose: true }));
    let bestMove = null;
    let bestValue = -Infinity;
    
    for (const move of moves) {
        game.move(move);
        const value = minimaxWithQuiescence(depth - 1, -Infinity, Infinity, false);
        game.undo();
        
        if (value > bestValue) {
            bestValue = value;
            bestMove = move;
        }
    }
    
    return bestMove;
}
