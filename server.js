require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const http = require('http');
const socketIo = require('socket.io');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const cors = require('cors');

const User = require('./models/User');
const Post = require('./models/Post');
const authMiddleware = require('./middleware/auth');
const connectDB = require('./config/db');

const app = express();
const server = http.createServer(app);
const io = socketIo(server);

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const storage = multer.diskStorage({
    destination: './public/uploads/',
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

connectDB();

const JWT_SECRET = process.env.JWT_SECRET;


// ==========================================
// 🔐 AUTHENTICATION
// ==========================================

app.post('/api/auth/signup', async (req, res) => {
    try {
        const { username, email, password, role } = req.body;
        const existingUser = await User.findOne({ email });
        if (existingUser) return res.status(400).json({ error: "Email taken" });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = new User({ username, email, password: hashedPassword, role });
        await newUser.save();
        res.status(201).json({ message: "Success" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email });
        if (!user) return res.status(400).json({ error: "Invalid credentials" });

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) return res.status(400).json({ error: "Invalid credentials" });

        const payload = { userId: user._id, username: user.username, role: user.role };
        const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });

        res.json({ message: "Success", token, username: user.username });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ==========================================
// 📤 POST ROUTING
// ==========================================

app.get('/api/posts', authMiddleware, async (req, res) => {
    try {
        const posts = await Post.find().populate('userId', 'username').sort({ createdAt: -1 });
        res.json(posts);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/posts', authMiddleware, upload.single('image'), async (req, res) => {
    try {
        const { title, subject, description } = req.body;
        const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
        
        const newPost = new Post({ title, subject, description, imageUrl, userId: req.user.userId });
        const savedPost = await newPost.save();
        
        const postData = savedPost.toObject();
        postData.userId = { _id: req.user.userId, username: req.user.username };

        io.emit('postAdded', postData);
        res.status(201).json({ message: "Post uploaded", post: postData });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// ==========================================
// 💬 HYBRID INTERACTION APIS
// ==========================================

// 1. ADD COMMENT (TEXT ONLY)
app.post('/api/posts/:id/comment', authMiddleware, async (req, res) => {
    try {
        const { text } = req.body;
        if (!text) return res.status(400).json({ error: "Text is required for a comment" });

        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ error: "Post not found" });

        const newComment = {
            userId: req.user.userId,
            username: req.user.username,
            text: text,
            createdAt: new Date()
        };

        post.comments.push(newComment);
        await post.save();

        // Broadcast directly to all clients
        io.emit('commentAdded', { postId: post._id, comment: newComment });
        
        res.status(201).json({ message: "Comment Added" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 2. UPLOAD SOLUTION (FILE + OPTIONAL DESCRIPTION)
app.post('/api/posts/:id/solution', authMiddleware, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) return res.status(400).json({ error: "A file must be uploaded for a solution" });

        const post = await Post.findById(req.params.id);
        if (!post) return res.status(404).json({ error: "Post not found" });

        const newSolution = {
            userId: req.user.userId,
            username: req.user.username,
            file: `/uploads/${req.file.filename}`,
            description: req.body.description || "",
            createdAt: new Date()
        };

        post.solutions.push(newSolution);
        await post.save();

        // Broadcast directly to all clients
        io.emit('solutionAdded', { postId: post._id, solution: newSolution });

        res.status(201).json({ message: "Solution Uploaded" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});


// ==========================================
// ⚡ SOCKET.IO EXCLUSIVE EVENTS (Likes)
// ==========================================

io.on("connection", (socket) => {
    console.log("A user connected via WebSocket:", socket.id);

    // Likes are super lightweight, handled purely over socket without REST overhead
    socket.on("likePost", async (data) => {
        try {
            const post = await Post.findById(data.postId);
            if (!post) return;

            if (!post.likes.includes(data.userId)) {
                post.likes.push(data.userId);
                await post.save();
                io.emit("updateLikes", { postId: post._id, likes: post.likes.length });
            }
        } catch (err) {
            console.error(err);
        }
    });

    socket.on("disconnect", () => console.log("User disconnected:", socket.id));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`📡 Server running on http://localhost:${PORT}`);
});
