const db = require('../config/db');

const User = {
    // Find user by email
    findByEmail: (email, callback) => {
        db.get('SELECT * FROM users WHERE email = ?', [email], callback);
    },

    // Find user by ID
    findById: (id, callback) => {
        db.get('SELECT id, name, email, phone, diseases, created_at FROM users WHERE id = ?', [id], callback);
    },

    // Register new user
    create: (userData, callback) => {
        const { name, email, phone, password, diseases } = userData;
        db.run(
            'INSERT INTO users (name, email, phone, password, diseases) VALUES (?, ?, ?, ?, ?)',
            [name, email, phone, password, diseases || ''],
            function(err) {
                callback(err, this ? this.lastID : null);
            }
        );
    },

    // Update user details (name, phone, diseases, and optional password)
    update: (id, userData, callback) => {
        const { name, phone, password, diseases } = userData;
        if (password) {
            db.run(
                'UPDATE users SET name = ?, phone = ?, password = ?, diseases = ? WHERE id = ?',
                [name, phone, password, diseases || '', id],
                callback
            );
        } else {
            db.run(
                'UPDATE users SET name = ?, phone = ?, diseases = ? WHERE id = ?',
                [name, phone, diseases || '', id],
                callback
            );
        }
    }
};

module.exports = User;
