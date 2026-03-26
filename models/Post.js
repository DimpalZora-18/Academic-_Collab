const mongoose = require('mongoose');

const postSchema = new mongoose.Schema({
    title:       { type: String, required: true },
    subject:     { type: String, required: true },
    description: { type: String, required: true },
    imageUrl:    { type: String }, 
    userId:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    likes:       [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // Prevent duplicates
    
    comments: [{
        userId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        username:  String,
        text:      String,
        createdAt: { type: Date, default: Date.now }
    }],

    solutions: [{
        userId:    { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        username:  String,
        file:      String, // Path to uploaded file/image
        description: String,
        createdAt: { type: Date, default: Date.now }
    }],

    createdAt:   { type: Date, default: Date.now }
});

module.exports = mongoose.model('Post', postSchema);
