const db = require('../config/db');

const Order = {
    // Create an order checkout record
    create: (orderData, callback) => {
        const { user_id, items, total } = orderData;
        const itemsStr = typeof items === 'string' ? items : JSON.stringify(items);
        
        db.run(
            'INSERT INTO orders (user_id, items, total) VALUES (?, ?, ?)',
            [user_id, itemsStr, total],
            function(err) {
                callback(err, this ? this.lastID : null);
            }
        );
    },

    // Retrieve order checkouts for a user ID
    findByUserId: (userId, callback) => {
        db.all(
            'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
            [userId],
            callback
        );
    }
};

module.exports = Order;
