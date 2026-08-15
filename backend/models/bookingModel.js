const db = require('../config/db');

const Booking = {
    // Create an appointment booking
    create: (bookingData, callback) => {
        const { user_id, patient_name, phone, email, date, doctor, time_slot } = bookingData;
        db.run(
            `INSERT INTO bookings (user_id, patient_name, phone, email, date, doctor, time_slot) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [user_id, patient_name, phone, email || '', date, doctor, time_slot],
            function(err) {
                callback(err, this ? this.lastID : null);
            }
        );
    },

    // Retrieve appointments for a specific user ID
    findByUserId: (userId, callback) => {
        db.all(
            'SELECT * FROM bookings WHERE user_id = ? ORDER BY date DESC, created_at DESC',
            [userId],
            callback
        );
    },

    // Update appointment booking status to 'Cancelled'
    cancel: (id, userId, callback) => {
        db.run(
            `UPDATE bookings SET status = 'Cancelled' WHERE id = ? AND user_id = ?`,
            [id, userId],
            function(err) {
                callback(err, this ? this.changes : 0);
            }
        );
    }
};

module.exports = Booking;
