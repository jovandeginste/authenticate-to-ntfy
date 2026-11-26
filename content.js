/**
 * content.js
 * Detects the link pattern and adds an ntfy notification button.
 */

const LINK_PATTERN = /^https:\/\/icts\.kuleuven\.be\/apps\/authenticator\//;

// --- NTFY CONFIGURATION ---
const DEFAULT_NTFY_SERVER = 'https://ntfy.sh';
const DEFAULT_NTFY_TOPIC = 'default-link-alerts';
const NTFY_ICON = 'https://play-lh.googleusercontent.com/1tfPDnLuaGVet63nVDT4aT2ebarC6r_EVRHghQT17IqQg_2Yg3swfUfed2OV_SoBSFc';
const NTFY_TOPIC_STORAGE_KEY = 'ntfyTopic';
const NTFY_SERVER_STORAGE_KEY = 'ntfyServer';
const NTFY_USERNAME_STORAGE_KEY = 'ntfyUsername';
const NTFY_PASSWORD_STORAGE_KEY = 'ntfyPassword';

const BUTTON_ID = 'ntfy-link-button';
const BUTTON_LABEL = '🔔 Send Link to ntfy';
const BUTTON_IDLE_COLOR = '#0056b3';
const BUTTON_LOADING_COLOR = '#7fbfff';
const BUTTON_WIDTH = '220px';
const NEXTAUTH_BUTTON_ID = 'nextauth-button';

async function getNtfyConfig() {
  const result = await browser.storage.local.get([
    NTFY_TOPIC_STORAGE_KEY,
    NTFY_SERVER_STORAGE_KEY,
    NTFY_USERNAME_STORAGE_KEY,
    NTFY_PASSWORD_STORAGE_KEY
  ]);

  return {
    topic: result[NTFY_TOPIC_STORAGE_KEY] || DEFAULT_NTFY_TOPIC,
    server: result[NTFY_SERVER_STORAGE_KEY] || DEFAULT_NTFY_SERVER,
    username: result[NTFY_USERNAME_STORAGE_KEY] || '',
    password: result[NTFY_PASSWORD_STORAGE_KEY] || ''
  };
}

function setButtonLoading(button) {
  button.disabled = true;
  button.style.backgroundColor = BUTTON_LOADING_COLOR;
  button.innerHTML = '<span class="ntfy-spinner"></span>Sending...';
}

function resetButton(button) {
  button.disabled = false;
  button.style.backgroundColor = BUTTON_IDLE_COLOR;
  button.textContent = BUTTON_LABEL;
}

function setButtonError(button, message) {
  button.disabled = false;
  button.textContent = message;
  button.style.backgroundColor = '#dc3545'; // Red
}

function toBasicAuthHeader(username, password) {
  if (!username || !password) {
    return null;
  }

  return `Basic ${btoa(`${username}:${password}`)}`;
}

function findTargetLink() {
  const allLinks = document.querySelectorAll('a');
  for (const link of allLinks) {
    if (link.href && LINK_PATTERN.test(link.href)) {
      return link.href;
    }
  }
  return null;
}

async function sendNtfyNotification(linkUrl) {
  const ntfyConfig = await getNtfyConfig();
  const ntfyUrl = `${ntfyConfig.server}/${encodeURIComponent(ntfyConfig.topic)}`;

  const headers = {
    'Title': 'KU Leuven login',
    'Priority': 'urgent',
    'Icon': NTFY_ICON,
    'Click': linkUrl,
    'Cache': 'no',
    'Firebase': 'no'
  };

  const authHeader = toBasicAuthHeader(ntfyConfig.username, ntfyConfig.password);
  if (authHeader) {
    headers.Authorization = authHeader;
  }

  fetch(ntfyUrl, {
    method: 'POST',
    headers: headers,
    body: 'Please log in'
  })
    .then(response => {
      const button = document.getElementById(BUTTON_ID);
      if (response.ok) {
        console.log('ntfy notification sent successfully!');
        if (button) {
          button.disabled = true;
          button.textContent = '✅ Notified ntfy!';
          button.style.backgroundColor = '#28a745'; // Green
          setTimeout(() => resetButton(button), 3000);
        }
      } else {
        console.error(`ntfy request failed: ${response.status} ${response.statusText}`);
        if (button) {
          setButtonError(button, `❌ Error: ${response.status}`);
        }
      }
    })
    .catch(error => {
      console.error('Error sending ntfy notification:', error);
      const button = document.getElementById(BUTTON_ID);
      if (button) {
        setButtonError(button, '❌ Network Error');
      }
    });
}

function createNtfyButton(linkUrl) {
  if (document.getElementById(BUTTON_ID)) {
    return;
  }

  const style = document.createElement('style');
  style.textContent = `
    @keyframes ntfy-spin { to { transform: rotate(360deg); } }
    #${BUTTON_ID} .ntfy-spinner {
      display: inline-block;
      width: 12px;
      height: 12px;
      margin-right: 6px;
      vertical-align: -2px;
      border: 2px solid rgba(255, 255, 255, 0.4);
      border-top-color: white;
      border-radius: 50%;
      animation: ntfy-spin 0.8s linear infinite;
    }
  `;
  document.head.appendChild(style);

  const button = document.createElement('button');
  button.id = BUTTON_ID;
  button.textContent = BUTTON_LABEL;

  button.style.cssText = `
    position: fixed;
    top: 10px;
    right: 10px;
    z-index: 99999;
    background-color: ${BUTTON_IDLE_COLOR};
    color: white;
    border: none;
    padding: 8px 15px;
    width: ${BUTTON_WIDTH};
    box-sizing: border-box;
    border-radius: 4px;
    cursor: pointer;
    font-weight: bold;
    transition: background-color 0.3s;
  `;

  button.addEventListener('click', () => {
    setButtonLoading(button);
    sendNtfyNotification(linkUrl).catch(error => {
      console.error('Error sending ntfy notification:', error);
      setButtonError(button, '❌ Network Error');
    });
  });

  document.body.appendChild(button);
}

function createNextAuthButton(linkUrl) {
  if (document.getElementById(NEXTAUTH_BUTTON_ID)) {
    return;
  }

  const payload = new URL(linkUrl).pathname.split('/').filter(Boolean).pop();
  if (!payload) {
    return;
  }

  const button = document.createElement('button');
  button.id = NEXTAUTH_BUTTON_ID;
  button.textContent = '📲 Open in app';

  button.style.cssText = `
    position: fixed;
    top: 60px;
    right: 10px;
    z-index: 99999;
    background-color: ${BUTTON_IDLE_COLOR};
    color: white;
    border: none;
    padding: 8px 15px;
    width: ${BUTTON_WIDTH};
    box-sizing: border-box;
    border-radius: 4px;
    cursor: pointer;
    font-weight: bold;
    transition: background-color 0.3s;
  `;

  button.addEventListener('click', () => {
    window.location.href = `nextauth://${payload}`;
  });

  document.body.appendChild(button);
}

async function init() {
  const targetLink = findTargetLink();
  if (targetLink) {
    createNtfyButton(targetLink);
    createNextAuthButton(targetLink);
    observer.disconnect();
  }
}

const config = { childList: true, subtree: true };

const observer = new MutationObserver((mutationsList, observer) => {
  init();
});

observer.observe(document.body, config);

// Run a check immediately on load, in case the element is there right away
init();
