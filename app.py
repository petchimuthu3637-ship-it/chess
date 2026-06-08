"""
Premium Chess Web Application
Main Flask application with SocketIO for real-time multiplayer
"""

from flask import Flask, render_template, request, redirect, url_for, session, jsonify
from flask_socketio import SocketIO, emit, join_room, leave_room
from werkzeug.security import generate_password_hash, check_password_hash
import mysql.connector
from mysql.connector import Error
import random
import string
from datetime import datetime
import json
import os

app = Flask(__name__)
app.config['SECRET_KEY'] = 'your-secret-key-change-in-production'

# MySQL Database Configuration
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': '12345',
    'database': 'chess_db'
}

socketio = SocketIO(app, cors_allowed_origins="*")

# Global storage for active games and rooms
active_games = {}
room_players = {}
player_sockets = {}

def get_db_connection():
    """Create a MySQL database connection"""
    try:
        conn = mysql.connector.connect(**db_config)
        return conn
    except Error as e:
        print(f"Database connection error: {e}")
        return None

def generate_room_code():
    """Generate a unique 6-character room code"""
    while True:
        code = ''.join(random.choices(string.ascii_uppercase + string.digits, k=6))
        if code not in active_games:
            return code

# ==================== AUTHENTICATION ROUTES ====================

@app.route('/')
def index():
    """Home page - redirect to login if not authenticated"""
    if 'user_id' in session:
        return render_template('index.html', username=session.get('username'))
    return redirect(url_for('login'))

@app.route('/login', methods=['GET', 'POST'])
def login():
    """User login page"""
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')
        
        conn = get_db_connection()
        if conn:
            cursor = conn.cursor(dictionary=True)
            cursor.execute('SELECT * FROM users WHERE username = %s', (username,))
            user = cursor.fetchone()
            conn.close()
            
            if user and check_password_hash(user['password'], password):
                session['user_id'] = user['id']
                session['username'] = user['username']
                return redirect(url_for('index'))
            else:
                return render_template('login.html', error='Invalid username or password')
        else:
            return render_template('login.html', error='Database connection failed')
    
    return render_template('login.html')

@app.route('/register', methods=['GET', 'POST'])
def register():
    """User registration page"""
    if request.method == 'POST':
        username = request.form.get('username')
        email = request.form.get('email')
        password = request.form.get('password')
        confirm_password = request.form.get('confirm_password')
        
        if password != confirm_password:
            return render_template('register.html', error='Passwords do not match')
        
        if len(password) < 6:
            return render_template('register.html', error='Password must be at least 6 characters')
        
        conn = get_db_connection()
        if conn:
            cursor = conn.cursor(dictionary=True)
            
            # Check if username or email already exists
            cursor.execute('SELECT * FROM users WHERE username = %s OR email = %s', (username, email))
            if cursor.fetchone():
                conn.close()
                return render_template('register.html', error='Username or email already exists')
            
            # Create new user
            hashed_password = generate_password_hash(password)
            cursor.execute(
                'INSERT INTO users (username, email, password) VALUES (%s, %s, %s)',
                (username, email, hashed_password)
            )
            conn.commit()
            conn.close()
            
            return redirect(url_for('login'))
        else:
            return render_template('register.html', error='Database connection failed')
    
    return render_template('register.html')

@app.route('/logout')
def logout():
    """User logout"""
    session.clear()
    return redirect(url_for('login'))

# ==================== GAME ROUTES ====================

@app.route('/game')
def game():
    """Game page - requires authentication"""
    if 'user_id' not in session:
        return redirect(url_for('login'))
    
    game_mode = request.args.get('mode', 'local')
    room_code = request.args.get('room', None)
    bot_difficulty = request.args.get('difficulty', 'medium')
    
    return render_template(
        'game.html',
        username=session.get('username'),
        user_id=session.get('user_id'),
        game_mode=game_mode,
        room_code=room_code,
        bot_difficulty=bot_difficulty
    )

@app.route('/profile/<username>')
def profile(username):
    """User profile page"""
    if 'user_id' not in session:
        return redirect(url_for('login'))
    
    conn = get_db_connection()
    if conn:
        cursor = conn.cursor(dictionary=True)
        cursor.execute('SELECT * FROM users WHERE username = %s', (username,))
        user = cursor.fetchone()
        
        if not user:
            conn.close()
            return render_template('index.html', error='User not found')
        
        # Get recent matches
        cursor.execute('''
            SELECT * FROM matches 
            WHERE white_player_id = %s OR black_player_id = %s
            ORDER BY played_at DESC LIMIT 10
        ''', (user['id'], user['id']))
        matches = cursor.fetchall()
        
        conn.close()
        
        return render_template('profile.html', user=user, matches=matches, current_user_id=session.get('user_id'))
    else:
        return render_template('index.html', error='Database connection failed')

@app.route('/api/user/stats')
def user_stats():
    """API endpoint to get user statistics"""
    if 'user_id' not in session:
        return jsonify({'error': 'Not authenticated'}), 401
    
    conn = get_db_connection()
    if conn:
        cursor = conn.cursor(dictionary=True)
        cursor.execute('SELECT * FROM users WHERE id = %s', (session['user_id'],))
        user = cursor.fetchone()
        conn.close()
        
        return jsonify({
            'username': user['username'],
            'rating': user['rating'],
            'wins': user['wins'],
            'losses': user['losses'],
            'draws': user['draws']
        })
    else:
        return jsonify({'error': 'Database connection failed'}), 500

@app.route('/api/create_room', methods=['POST'])
def create_room():
    """Create a new multiplayer room"""
    if 'user_id' not in session:
        return jsonify({'error': 'Not authenticated'}), 401
    
    room_code = generate_room_code()
    active_games[room_code] = {
        'white_player': session['user_id'],
        'white_username': session['username'],
        'black_player': None,
        'black_username': None,
        'fen': 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
        'moves': [],
        'status': 'waiting',
        'created_at': datetime.now().isoformat()
    }
    room_players[room_code] = [session['user_id']]
    
    return jsonify({'room_code': room_code})

@app.route('/api/join_room', methods=['POST'])
def join_room():
    """Join an existing multiplayer room"""
    if 'user_id' not in session:
        return jsonify({'error': 'Not authenticated'}), 401
    
    data = request.json
    room_code = data.get('room_code')
    
    if room_code not in active_games:
        return jsonify({'error': 'Room not found'}), 404
    
    game = active_games[room_code]
    
    if game['black_player'] is not None:
        return jsonify({'error': 'Room is full'}), 400
    
    if game['white_player'] == session['user_id']:
        return jsonify({'error': 'Cannot join your own room'}), 400
    
    game['black_player'] = session['user_id']
    game['black_username'] = session['username']
    game['status'] = 'playing'
    room_players[room_code].append(session['user_id'])
    
    return jsonify({
        'room_code': room_code,
        'white_username': game['white_username'],
        'black_username': game['black_username']
    })

# ==================== SOCKET.IO EVENTS ====================

@socketio.on('connect')
def handle_connect():
    """Handle client connection"""
    if 'user_id' in session:
        player_sockets[session['user_id']] = request.sid

@socketio.on('disconnect')
def handle_disconnect():
    """Handle client disconnection"""
    if 'user_id' in session:
        if session['user_id'] in player_sockets:
            del player_sockets[session['user_id']]

@socketio.on('join_game_room')
def handle_join_game_room(data):
    """Handle player joining a game room via SocketIO"""
    room_code = data.get('room_code')
    if room_code:
        join_room(room_code)
        emit('player_joined', {'room_code': room_code}, room=room_code)

@socketio.on('leave_game_room')
def handle_leave_game_room(data):
    """Handle player leaving a game room"""
    room_code = data.get('room_code')
    if room_code:
        leave_room(room_code)
        emit('player_left', {'room_code': room_code}, room=room_code)

@socketio.on('make_move')
def handle_make_move(data):
    """Handle chess move in multiplayer game"""
    room_code = data.get('room_code')
    move = data.get('move')
    fen = data.get('fen')
    
    if room_code in active_games:
        game = active_games[room_code]
        game['fen'] = fen
        game['moves'].append(move)
        
        # Broadcast move to all players in the room
        emit('move_made', {
            'move': move,
            'fen': fen,
            'player': session.get('username')
        }, room=room_code)

@socketio.on('game_over')
def handle_game_over(data):
    """Handle game end and update database"""
    room_code = data.get('room_code')
    result = data.get('result')  # 'white', 'black', or 'draw'
    moves = data.get('moves', [])
    
    if room_code in active_games:
        game = active_games[room_code]
        
        # Update database with match result
        conn = get_db_connection()
        if conn:
            cursor = conn.cursor()
            
            # Update player statistics
            if result == 'white':
                cursor.execute('UPDATE users SET wins = wins + 1, rating = rating + 25 WHERE id = %s', 
                             (game['white_player'],))
                cursor.execute('UPDATE users SET losses = losses + 1, rating = rating - 25 WHERE id = %s', 
                             (game['black_player'],))
            elif result == 'black':
                cursor.execute('UPDATE users SET wins = wins + 1, rating = rating + 25 WHERE id = %s', 
                             (game['black_player'],))
                cursor.execute('UPDATE users SET losses = losses + 1, rating = rating - 25 WHERE id = %s', 
                             (game['white_player'],))
            else:  # draw
                cursor.execute('UPDATE users SET draws = draws + 1 WHERE id = %s', (game['white_player'],))
                cursor.execute('UPDATE users SET draws = draws + 1 WHERE id = %s', (game['black_player'],))
            
            # Save match to database
            cursor.execute('''
                INSERT INTO matches (white_player_id, black_player_id, winner, result, moves)
                VALUES (%s, %s, %s, %s, %s)
            ''', (game['white_player'], game['black_player'], result, result, json.dumps(moves)))
            
            conn.commit()
            conn.close()
        
        # Notify players
        emit('game_ended', {
            'result': result,
            'winner': game['white_username'] if result == 'white' else game['black_username'] if result == 'black' else 'Draw'
        }, room=room_code)
        
        # Clean up game
        del active_games[room_code]
        if room_code in room_players:
            del room_players[room_code]

@socketio.on('chat_message')
def handle_chat_message(data):
    """Handle chat messages in game room"""
    room_code = data.get('room_code')
    message = data.get('message')
    username = session.get('username')
    
    if room_code:
        emit('chat_received', {
            'username': username,
            'message': message,
            'timestamp': datetime.now().strftime('%H:%M')
        }, room=room_code)

# ==================== ERROR HANDLERS ====================

@app.errorhandler(404)
def not_found(error):
    return render_template('index.html', error='Page not found'), 404

@app.errorhandler(500)
def server_error(error):
    return render_template('index.html', error='Server error'), 500

# ==================== MAIN ENTRY POINT ====================

if __name__ == '__main__':
    # Run the application
    socketio.run(app, debug=True, host='0.0.0.0', port=5000)
