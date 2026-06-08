"""
Premium Chess - MySQL Database Setup Script
Run this script to create the database and tables
"""

import mysql.connector
from mysql.connector import Error

# MySQL Configuration
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': '12345'
}

def setup_database():
    """Create database and tables"""
    try:
        # Connect to MySQL server (without database)
        conn = mysql.connector.connect(**db_config)
        cursor = conn.cursor()
        
        # Create database
        cursor.execute("CREATE DATABASE IF NOT EXISTS chess_db")
        print("Database 'chess_db' created or already exists")
        
        # Switch to the database
        cursor.execute("USE chess_db")
        
        # Create users table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                username VARCHAR(50) UNIQUE NOT NULL,
                email VARCHAR(100) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                rating INT DEFAULT 1200,
                wins INT DEFAULT 0,
                losses INT DEFAULT 0,
                draws INT DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_username (username),
                INDEX idx_email (email)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ''')
        print("Table 'users' created or already exists")
        
        # Create matches table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS matches (
                id INT AUTO_INCREMENT PRIMARY KEY,
                white_player_id INT,
                black_player_id INT,
                winner VARCHAR(10),
                result VARCHAR(10),
                moves TEXT,
                played_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (white_player_id) REFERENCES users(id) ON DELETE SET NULL,
                FOREIGN KEY (black_player_id) REFERENCES users(id) ON DELETE SET NULL,
                INDEX idx_played_at (played_at),
                INDEX idx_white_player (white_player_id),
                INDEX idx_black_player (black_player_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ''')
        print("Table 'matches' created or already exists")
        
        # Create friends table
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS friends (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT,
                friend_id INT,
                status VARCHAR(20) DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (friend_id) REFERENCES users(id) ON DELETE CASCADE,
                UNIQUE KEY unique_friendship (user_id, friend_id),
                INDEX idx_user_id (user_id),
                INDEX idx_friend_id (friend_id),
                INDEX idx_status (status)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        ''')
        print("Table 'friends' created or already exists")
        
        conn.commit()
        cursor.close()
        conn.close()
        
        print("\n[SUCCESS] Database and tables created successfully!")
        print("[SUCCESS] You can now run the application with: python app.py")
        
    except Error as e:
        print(f"Error creating database: {e}")
        print("\nMake sure MySQL is running and the password is correct.")
        print("Current configuration:")
        print(f"  Host: {db_config['host']}")
        print(f"  User: {db_config['user']}")
        print(f"  Password: {db_config['password']}")

if __name__ == '__main__':
    setup_database()
