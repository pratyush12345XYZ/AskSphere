(function() {
  // 1. Retrieve API key from script tag
  const scriptTag = document.currentScript;
  const apiKey = scriptTag ? scriptTag.getAttribute('data-api-key') : null;
  
  if (!apiKey) {
    console.error('AskSphere Widget Error: data-api-key attribute is missing.');
    return;
  }
  
  const API_URL = 'http://localhost:8000';
  
  // 2. Inject Styles
  const style = document.createElement('style');
  style.innerHTML = `
    .asksphere-widget-container {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 99999;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    .asksphere-launcher {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background-color: #7C3AED;
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      transition: background-color 150ms ease, transform 150ms ease;
    }
    .asksphere-launcher:hover {
      background-color: #6D28D9;
      transform: scale(1.05);
    }
    .asksphere-chatbox {
      width: 360px;
      height: 500px;
      background-color: #111111;
      border: 1px solid #222222;
      border-radius: 12px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
      display: flex;
      flex-direction: column;
      overflow: hidden;
      margin-bottom: 16px;
      display: none;
      color: #EDEDED;
    }
    .asksphere-chatbox-header {
      background-color: #1A1A1A;
      padding: 14px 16px;
      font-weight: 600;
      font-size: 14px;
      border-bottom: 1px solid #222222;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .asksphere-chatbox-close {
      cursor: pointer;
      opacity: 0.6;
      font-size: 16px;
    }
    .asksphere-chatbox-close:hover {
      opacity: 1;
    }
    .asksphere-chatbox-messages {
      flex: 1;
      padding: 16px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
      font-size: 13px;
    }
    .asksphere-message {
      padding: 8px 12px;
      border-radius: 8px;
      max-width: 85%;
      line-height: 1.4;
    }
    .asksphere-message.user {
      align-self: flex-end;
      background-color: #1E1040;
      color: #EDEDED;
      border: 1px solid rgba(124, 58, 237, 0.2);
    }
    .asksphere-message.assistant {
      align-self: flex-start;
      background-color: #1A1A1A;
      color: #EDEDED;
      border: 1px solid #222222;
    }
    .asksphere-citations {
      margin-top: 8px;
      font-size: 10px;
      color: #888888;
      border-top: 1px solid #222222;
      padding-top: 6px;
    }
    .asksphere-citation-badge {
      display: inline-block;
      background-color: #222222;
      color: #888888;
      padding: 2px 6px;
      border-radius: 4px;
      margin-right: 4px;
      margin-top: 4px;
    }
    .asksphere-chatbox-input-container {
      padding: 12px;
      border-top: 1px solid #222222;
      display: flex;
      gap: 8px;
      background-color: #111111;
    }
    .asksphere-chatbox-input {
      flex: 1;
      height: 32px;
      background-color: #0A0A0A;
      border: 1px solid #222222;
      border-radius: 6px;
      color: #EDEDED;
      padding: 0 10px;
      font-size: 13px;
      outline: none;
    }
    .asksphere-chatbox-input:focus {
      border-color: #7C3AED;
    }
    .asksphere-chatbox-send {
      height: 32px;
      padding: 0 14px;
      background-color: #7C3AED;
      color: white;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      font-size: 12px;
      font-weight: 500;
    }
    .asksphere-chatbox-send:hover {
      background-color: #6D28D9;
    }
  `;
  document.head.appendChild(style);
  
  // 3. Create DOM Elements
  const container = document.createElement('div');
  container.className = 'asksphere-widget-container';
  
  const chatbox = document.createElement('div');
  chatbox.className = 'asksphere-chatbox';
  chatbox.innerHTML = `
    <div class="asksphere-chatbox-header">
      <span>Ask Knowledge Base</span>
      <span class="asksphere-chatbox-close">✕</span>
    </div>
    <div class="asksphere-chatbox-messages">
      <div class="asksphere-message assistant">
        Hello! I can answer questions grounded in your company's uploaded documentation. What can I help you with?
      </div>
    </div>
    <div class="asksphere-chatbox-input-container">
      <input type="text" class="asksphere-chatbox-input" placeholder="Type a message..." />
      <button class="asksphere-chatbox-send">Send</button>
    </div>
  `;
  
  const launcher = document.createElement('div');
  launcher.className = 'asksphere-launcher';
  launcher.innerHTML = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
    </svg>
  `;
  
  container.appendChild(chatbox);
  container.appendChild(launcher);
  document.body.appendChild(container);
  
  // 4. Set Event Listeners
  const closeBtn = chatbox.querySelector('.asksphere-chatbox-close');
  const inputEl = chatbox.querySelector('.asksphere-chatbox-input');
  const sendBtn = chatbox.querySelector('.asksphere-chatbox-send');
  const msgContainer = chatbox.querySelector('.asksphere-chatbox-messages');
  
  launcher.addEventListener('click', () => {
    const isVisible = chatbox.style.display === 'flex';
    chatbox.style.display = isVisible ? 'none' : 'flex';
  });
  
  closeBtn.addEventListener('click', () => {
    chatbox.style.display = 'none';
  });
  
  const appendMessage = (text, role, sources = []) => {
    const msg = document.createElement('div');
    msg.className = `asksphere-message ${role}`;
    
    // Replace newline characters with br tags
    let formattedText = text.replace(/\\n/g, '<br/>');
    // Basic Markdown cleanups (remove bold markers for simple widget display)
    formattedText = formattedText.replace(/\\*\\*/g, '');
    
    msg.innerHTML = formattedText;
    
    if (sources && sources.length > 0) {
      const citationsDiv = document.createElement('div');
      citationsDiv.className = 'asksphere-citations';
      citationsDiv.innerHTML = '<strong>Sources:</strong>';
      
      sources.forEach(src => {
        const badge = document.createElement('span');
        badge.className = 'asksphere-citation-badge';
        badge.innerText = src.page ? `${src.filename} (Pg ${src.page})` : src.filename;
        citationsDiv.appendChild(badge);
      });
      msg.appendChild(citationsDiv);
    }
    
    msgContainer.appendChild(msg);
    msgContainer.scrollTop = msgContainer.scrollHeight;
  };
  
  const handleQuery = async () => {
    const query = inputEl.value.trim();
    if (!query) return;
    
    inputEl.value = '';
    appendMessage(query, 'user');
    
    // Add loading indicator
    const loadingEl = document.createElement('div');
    loadingEl.className = 'asksphere-message assistant';
    loadingEl.innerText = 'Typing...';
    msgContainer.appendChild(loadingEl);
    msgContainer.scrollTop = msgContainer.scrollHeight;
    
    try {
      const response = await fetch(`${API_URL}/chat/public/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey
        },
        body: JSON.stringify({ query: query })
      });
      
      // Remove loading
      msgContainer.removeChild(loadingEl);
      
      if (!response.ok) {
        throw new Error('API request failed');
      }
      
      const data = await response.json();
      appendMessage(data.answer, 'assistant', data.sources);
    } catch (err) {
      if (loadingEl.parentNode) {
        msgContainer.removeChild(loadingEl);
      }
      appendMessage('Unable to complete response. Please check connections.', 'assistant');
    }
  };
  
  sendBtn.addEventListener('click', handleQuery);
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      handleQuery();
    }
  });
})();
