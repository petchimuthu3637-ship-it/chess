/**
 * Premium Chess - Authentication & Theme Handler
 * Handles user authentication and theme switching
 */

// Theme management
const themes = ['dark', 'classic', 'neon', 'wooden'];
let currentTheme = localStorage.getItem('chessTheme') || 'dark';

/**
 * Initialize theme on page load
 */
document.addEventListener('DOMContentLoaded', function() {
    applyTheme(currentTheme);
    setupThemeHandlers();
    setupFormValidation();
});

/**
 * Apply theme to body
 */
function applyTheme(theme) {
    // Remove all theme classes
    themes.forEach(t => {
        document.body.classList.remove(`${t}-theme`);
    });
    
    // Add selected theme class
    document.body.classList.add(`${theme}-theme`);
    
    // Save to localStorage
    localStorage.setItem('chessTheme', theme);
    currentTheme = theme;
}

/**
 * Setup theme handlers
 */
function setupThemeHandlers() {
    const themeOptions = document.querySelectorAll('.theme-option');
    
    themeOptions.forEach(option => {
        option.addEventListener('click', (e) => {
            e.preventDefault();
            const theme = option.dataset.theme;
            applyTheme(theme);
        });
    });
}

/**
 * Setup form validation
 */
function setupFormValidation() {
    const loginForm = document.querySelector('.auth-form[action*="login"]');
    const registerForm = document.querySelector('.auth-form[action*="register"]');
    
    if (loginForm) {
        loginForm.addEventListener('submit', validateLoginForm);
    }
    
    if (registerForm) {
        registerForm.addEventListener('submit', validateRegisterForm);
    }
}

/**
 * Validate login form
 */
function validateLoginForm(e) {
    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    
    if (!username) {
        e.preventDefault();
        showError('Please enter your username');
        return false;
    }
    
    if (!password) {
        e.preventDefault();
        showError('Please enter your password');
        return false;
    }
    
    return true;
}

/**
 * Validate register form
 */
function validateRegisterForm(e) {
    const username = document.getElementById('username').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm_password').value;
    
    if (!username) {
        e.preventDefault();
        showError('Please enter a username');
        return false;
    }
    
    if (username.length < 3) {
        e.preventDefault();
        showError('Username must be at least 3 characters');
        return false;
    }
    
    if (!email) {
        e.preventDefault();
        showError('Please enter your email');
        return false;
    }
    
    if (!isValidEmail(email)) {
        e.preventDefault();
        showError('Please enter a valid email address');
        return false;
    }
    
    if (!password) {
        e.preventDefault();
        showError('Please enter a password');
        return false;
    }
    
    if (password.length < 6) {
        e.preventDefault();
        showError('Password must be at least 6 characters');
        return false;
    }
    
    if (password !== confirmPassword) {
        e.preventDefault();
        showError('Passwords do not match');
        return false;
    }
    
    return true;
}

/**
 * Validate email format
 */
function isValidEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

/**
 * Show error message
 */
function showError(message) {
    // Check if error message element exists
    let errorElement = document.querySelector('.error-message');
    
    if (!errorElement) {
        // Create error element
        errorElement = document.createElement('div');
        errorElement.className = 'error-message';
        const form = document.querySelector('.auth-form');
        if (form) {
            form.insertBefore(errorElement, form.firstChild);
        }
    }
    
    errorElement.textContent = message;
    errorElement.style.display = 'block';
    
    // Add shake animation
    errorElement.classList.add('shake');
    setTimeout(() => {
        errorElement.classList.remove('shake');
    }, 500);
}

/**
 * Get current theme
 */
function getCurrentTheme() {
    return currentTheme;
}

/**
 * Set theme programmatically
 */
function setTheme(theme) {
    if (themes.includes(theme)) {
        applyTheme(theme);
    }
}

/**
 * Toggle between light and dark themes (if needed)
 */
function toggleTheme() {
    const currentIndex = themes.indexOf(currentTheme);
    const nextIndex = (currentIndex + 1) % themes.length;
    applyTheme(themes[nextIndex]);
}

/**
 * Clear authentication data
 */
function clearAuthData() {
    localStorage.removeItem('chessTheme');
    sessionStorage.clear();
}

/**
 * Check if user is authenticated
 */
function isAuthenticated() {
    // This would typically check session/cookies
    // For now, we'll check if we're on a protected page
    return document.body.classList.contains('authenticated');
}

/**
 * Get user info from session
 */
function getUserInfo() {
    // This would typically get user info from session/cookies
    // For now, return null
    return null;
}
