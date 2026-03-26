const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
    username:  { type: String, required: true, unique: true },
    email:     { type: String, required: true, unique: true },
    password:  { type: String, required: true }, // Hashed
    role:      { type: String, enum: ['Student', 'Faculty'], default: 'Student' },
    createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('User', userSchema);
