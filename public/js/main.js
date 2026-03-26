// public/js/main.js

const token = localStorage.getItem('token');
const loggedInUsername = localStorage.getItem('username');

if (!token) {
    window.location.href = 'login.html';
}

document.getElementById('userInfo').innerText = `Welcome, ${loggedInUsername}`;

const socket = io();

function parseJwt (token) {
    var base64Url = token.split('.')[1];
    var base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    var jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function(c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
    }).join(''));

    return JSON.parse(jsonPayload);
}
const userPayload = parseJwt(token);

// 1. Initial Fetch
async function fetchPosts() {
    try {
        const response = await fetch('/api/posts', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const posts = await response.json();
        posts.forEach(post => {
            renderPost(post, false);
        });
    } catch(err) {
        console.error("Error fetching", err);
    }
}
fetchPosts();

// 2. Upload New Post
document.getElementById('uploadForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('title', document.getElementById('title').value);
    formData.append('subject', document.getElementById('subject').value);
    formData.append('description', document.getElementById('description').value);
    
    const imageFile = document.getElementById('image').files[0];
    if (imageFile) formData.append('image', imageFile);

    await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
    });
    document.getElementById('uploadForm').reset();
});

// 3. Render Post UI Complete
function renderPost(post, prepend = true) {
    const postDiv = document.createElement('div');
    postDiv.className = 'post';
    const elementId = post._id; 
    postDiv.id = `post-${elementId}`;
    
    const authorName = post.userId?.username || 'Unknown';

    // Build Comments
    let commentsHTML = '';
    if(post.comments) {
        post.comments.forEach(c => {
            commentsHTML += `<div class="item"><b>${c.username}</b> ${c.text}</div>`;
        });
    }

    // Build Solutions
    let solutionsHTML = '';
    if(post.solutions) {
        post.solutions.forEach(s => {
            solutionsHTML += `
                <div class="item">
                    <b>${s.username} (Solution)</b> 
                    <p style="margin:5px 0;">${s.description}</p>
                    <a href="${s.file}" target="_blank" style="color:#e74c3c;">View Attached File</a>
                    ${s.file.match(/\.(jpeg|jpg|gif|png)$/) ? `<br><img class="solution-img" src="${s.file}" width="150"/>` : ''}
                </div>`;
        });
    }
    
    postDiv.innerHTML = `
        <div style="font-size: 12px; color: gray;">Posted by ${authorName}</div>
        <h4>${post.title} - <span>${post.subject}</span></h4>
        <p>${post.description}</p>
        ${post.imageUrl ? `<img src="${post.imageUrl}" alt="Image"/>` : ''}
        
        <div class="actions">
            <!-- Like emitted over pure websocket -->
            <button onclick="likePost('${elementId}')">❤️ <span id="likes-count-${elementId}">${post.likes ? post.likes.length : 0}</span></button>
        </div>

        <div class="interaction-area">
            
            <div class="solutions-section">
                <h5>Solutions</h5>
                <div id="solutions-list-${elementId}">${solutionsHTML}</div>
                
                <div class="solution-form">
                    <form onsubmit="submitSolution(event, '${elementId}')">
                        <input type="text" id="sol-desc-${elementId}" placeholder="Solution description (optional)...">
                        <input type="file" id="sol-file-${elementId}" required>
                        <button type="submit" style="background: #e67e22; color: #fff; border:none; padding:6px; cursor:pointer;">Upload Solution</button>
                    </form>
                </div>
            </div>

            <div class="comments-section">
                <h5>Discussion Comments</h5>
                <div id="comments-list-${elementId}">${commentsHTML}</div>
                <div class="input-group">
                    <input type="text" id="comment-input-${elementId}" placeholder="Write a text comment...">
                    <button onclick="submitComment('${elementId}')">Post</button>
                </div>
            </div>

        </div>
    `;
    
    if (prepend) {
        document.getElementById('posts-container').prepend(postDiv);
    } else {
        document.getElementById('posts-container').appendChild(postDiv);
    }
}

// ==========================================
// ⚡ CLIENT ACTIONS
// ==========================================

window.likePost = function(postId) {
    socket.emit('likePost', { postId: postId, userId: userPayload.userId });
}

// Submit Comment via REST API
window.submitComment = async function(postId) {
    const inputField = document.getElementById(`comment-input-${postId}`);
    const text = inputField.value.trim();
    if (!text) return;

    await fetch(`/api/posts/${postId}/comment`, {
        method: 'POST',
        headers: { 
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json' 
        },
        body: JSON.stringify({ text })
    });

    inputField.value = ''; // clear
}

// Submit Solution via REST API (Multipart Form)
window.submitSolution = async function(event, postId) {
    event.preventDefault();
    const fileInput = document.getElementById(`sol-file-${postId}`);
    const descInput = document.getElementById(`sol-desc-${postId}`);

    if(!fileInput.files[0]) return alert("Please select a file to upload the solution.");

    const formData = new FormData();
    formData.append('file', fileInput.files[0]);
    if(descInput.value) formData.append('description', descInput.value);

    await fetch(`/api/posts/${postId}/solution`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        // Do NOT set Content-Type header manually when sending FormData, fetch calculates boundary automatically
        body: formData
    });

    // Reset fields
    fileInput.value = '';
    descInput.value = '';
}

function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    window.location.href = 'login.html';
}

// -------------------------------------------------------------
// --- SOCKET.IO LISTENERS ---
// -------------------------------------------------------------

socket.on('postAdded', (newPost) => renderPost(newPost, true));

socket.on('updateLikes', (data) => {
    const likeSpan = document.getElementById(`likes-count-${data.postId}`);
    if (likeSpan) likeSpan.innerText = data.likes;
});

socket.on('commentAdded', (data) => {
    const { postId, comment } = data;
    const commentsList = document.getElementById(`comments-list-${postId}`);
    if (commentsList) {
        commentsList.innerHTML += `<div class="item"><b>${comment.username}</b> ${comment.text}</div>`;
    }
});

socket.on('solutionAdded', (data) => {
    const { postId, solution } = data;
    const solutionsList = document.getElementById(`solutions-list-${postId}`);
    if (solutionsList) {
        solutionsList.innerHTML += `
        <div class="item">
            <b>${solution.username} (Solution)</b> 
            <p style="margin:5px 0;">${solution.description}</p>
            <a href="${solution.file}" target="_blank" style="color:#e74c3c;">View Attached File</a>
            ${solution.file.match(/\.(jpeg|jpg|gif|png)$/) ? `<br><img class="solution-img" src="${solution.file}" width="150"/>` : ''}
        </div>`;
    }
});
