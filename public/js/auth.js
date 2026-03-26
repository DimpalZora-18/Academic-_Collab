// public/js/auth.js

// Check if we are on dashboard without token
if (window.location.pathname.includes('dashboard.html') && !localStorage.getItem('token')) {
    window.location.href = 'login.html';
}

// 1. SIGNUP Logic
const signupForm = document.getElementById('signupForm');
if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;
        const role = document.getElementById('role').value;

        try {
            const response = await fetch('/api/auth/signup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password, role })
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.error);

            alert("Signup successful! Please login.");
            window.location.href = 'login.html';
        } catch (error) {
            alert(error.message);
        }
    });
}

// 2. LOGIN Logic
const loginForm = document.getElementById('loginForm');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('email').value;
        const password = document.getElementById('password').value;

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.error);

            // Store token and redirect
            localStorage.setItem('token', data.token);
            localStorage.setItem('username', data.username);
            window.location.href = 'dashboard.html';
        } catch (error) {
            alert(error.message);
        }
    });
}
