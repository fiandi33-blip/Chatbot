document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const userInput = document.getElementById('user-input');
    const sendBtn = document.getElementById('send-btn');
    const chatForm = document.getElementById('chat-form');
    const chatBox = document.getElementById('chat-box');
    const clearChatBtn = document.getElementById('clear-chat-btn');
    const connectionDot = document.getElementById('connection-dot');
    const connectionText = document.getElementById('connection-text');

    let apiKey = 'hidden_on_backend';
    let chatHistory = JSON.parse(localStorage.getItem('gemini_chat_history')) || [];

    // Initialize UI
    setApiReadyState(true);

    if (chatHistory.length > 0) {
        // Clear welcome screen
        chatBox.innerHTML = '';
        // Load history
        chatHistory.forEach(msg => {
            appendMessage(msg.role, msg.content, false);
        });
        scrollToBottom();
    }

    // Auto resize textarea
    userInput.addEventListener('input', function () {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
        if (this.value.trim() !== '') {
            sendBtn.disabled = false;
        } else {
            sendBtn.disabled = true;
        }
    });

    userInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (!this.disabled && this.value.trim() !== '') {
                chatForm.dispatchEvent(new Event('submit'));
            }
        }
    });

    // Save API Key
    // Form is no longer used for API Key

    // Clear Chat
    clearChatBtn.addEventListener('click', () => {
        if (confirm("Apakah Anda yakin ingin menghapus riwayat obrolan?")) {
            chatHistory = [];
            localStorage.removeItem('gemini_chat_history');
            chatBox.innerHTML = `
                <div class="welcome-screen">
                    <i class="fa-solid fa-sparkles welcome-icon"></i>
                    <h2>Halo, saya Asisten AI Anda!</h2>
                    <p>Saya dapat membantu Anda menjawab pertanyaan, menulis kode, dan banyak lagi.</p>
                </div>
            `;
        }
    });

    // Handle Form Submit
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = userInput.value.trim();

        if (!text || !apiKey) return;

        // Clear input
        userInput.value = '';
        userInput.style.height = 'auto';
        sendBtn.disabled = true;

        // Hide welcome screen if exists
        const welcomeScreen = document.querySelector('.welcome-screen');
        if (welcomeScreen) {
            welcomeScreen.remove();
        }

        // Add user message
        appendMessage('user', text, true);
        saveToHistory('user', text);

        // Show typing indicator
        const typingIndicator = createTypingIndicator();
        chatBox.appendChild(typingIndicator);
        scrollToBottom();

        // Call API
        try {
            const response = await fetchGeminiResponse(text, chatHistory);
            typingIndicator.remove();
            appendMessage('ai', response, true);
            saveToHistory('ai', response);
        } catch (error) {
            typingIndicator.remove();
            appendMessage('ai', `**Error:** ${error.message} \n\nPastikan API Key Anda valid dan koneksi internet stabil.`, true);
        }
    });

    function setApiReadyState(isReady) {
        if (isReady) {
            userInput.disabled = false;
            userInput.placeholder = "Ketik pesan Anda di sini...";
            connectionDot.className = 'dot online';
            connectionText.textContent = 'Siap Beroperasi';
        } else {
            userInput.disabled = true;
            sendBtn.disabled = true;
            userInput.placeholder = "Masukkan API Key terlebih dahulu...";
            connectionDot.className = 'dot offline';
            connectionText.textContent = 'Menunggu API Key';
        }
    }

    function appendMessage(role, content, animate) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role}`;

        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'avatar';
        avatarDiv.innerHTML = role === 'user' ? '<i class="fa-solid fa-user"></i>' : '<i class="fa-solid fa-robot"></i>';

        const bubbleDiv = document.createElement('div');
        bubbleDiv.className = 'bubble';

        // Parse markdown using marked.js
        if (role === 'ai') {
            bubbleDiv.innerHTML = marked.parse(content);
        } else {
            bubbleDiv.textContent = content; // User content text only to prevent XSS
        }

        messageDiv.appendChild(avatarDiv);
        messageDiv.appendChild(bubbleDiv);

        if (!animate) {
            messageDiv.style.animation = 'none';
        }

        chatBox.appendChild(messageDiv);
        scrollToBottom();
    }

    function createTypingIndicator() {
        const div = document.createElement('div');
        div.className = 'message ai id-typing';
        div.innerHTML = `
            <div class="avatar"><i class="fa-solid fa-robot"></i></div>
            <div class="bubble" style="padding: 0; background: transparent; border: none;">
                <div class="typing-indicator">
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                    <div class="typing-dot"></div>
                </div>
            </div>
        `;
        return div;
    }

    function scrollToBottom() {
        chatBox.scrollTop = chatBox.scrollHeight;
    }

    function saveToHistory(role, content) {
        chatHistory.push({ role, content });
        // Keep only last 50 messages to avoid localStorage quota issues
        if (chatHistory.length > 50) chatHistory = chatHistory.slice(-50);
        localStorage.setItem('gemini_chat_history', JSON.stringify(chatHistory));
    }

    async function fetchGeminiResponse(prompt, history) {
        // Construct conversation format for Gemini API
        const contents = [];
        // Only take the last 10 turns to save tokens
        const recentHistory = history.slice(0, -1).slice(-10);

        for (let msg of recentHistory) {
            contents.push({
                role: msg.role === 'user' ? 'user' : 'model',
                parts: [{ text: msg.content }]
            });
        }

        contents.push({
            role: 'user',
            parts: [{ text: prompt }]
        });

        const url = `http://localhost:3000/chat`;

        const data = {
            contents: contents
        };

        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error?.message || 'Terjadi kesalahan saat menghubungi server.');
        }

        if (result.candidates && result.candidates.length > 0) {
            return result.candidates[0].content.parts[0].text;
        } else {
            throw new Error('Menerima respons kosong dari API.');
        }
    }

});
