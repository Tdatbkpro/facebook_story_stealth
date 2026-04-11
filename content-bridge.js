// content-bridge.js — ISOLATED world, run_at: document_start

console.log('[Bridge] Khởi tạo');

// ========== GỬI RESOURCE URLs QUA postMessage ==========
const RESOURCE_URLS = {
    emojisJson:   chrome.runtime.getURL('data/emojis.json'),
    facebookJson: chrome.runtime.getURL('data/facebook.json'),
};

// Hàm gửi dữ liệu (URLs + stealth mode) sang MAIN world
function sendToMainWorld() {
    // Lấy trạng thái stealth mode từ storage
    chrome.storage.local.get(['stealthMode'], (result) => {
        const stealthModeEnabled = result.stealthMode !== false;
        
        window.postMessage({ 
            type: '__EXT_RESOURCE_URLS__', 
            urls: RESOURCE_URLS,
            stealthMode: stealthModeEnabled
        }, '*');
        
        console.log('[Bridge] Sent to MAIN - stealth mode:', stealthModeEnabled);
    });
}

// Gửi ngay lập tức
sendToMainWorld();

// Gửi lại nhiều lần để đảm bảo MAIN world nhận được
setTimeout(() => sendToMainWorld(), 50);
setTimeout(() => sendToMainWorld(), 200);
setTimeout(() => sendToMainWorld(), 500);

// Lắng nghe thay đổi từ popup (khi user toggle)
chrome.storage.onChanged.addListener((changes, namespace) => {
    if (changes.stealthMode) {
        const stealthModeEnabled = changes.stealthMode.newValue !== false;
        window.postMessage({
            type: '__STEALTH_MODE_CHANGE__',
            stealthMode: stealthModeEnabled
        }, '*');
        console.log('[Bridge] Stealth mode changed to:', stealthModeEnabled);
    }
});

// ========== PHẦN 1: NHẬN LỆNH TẢI TỪ MAIN WORLD ==========
window.addEventListener('__fb_story_download', (e) => {
    const { url, filename, type } = e.detail || {};
    if (!url) { console.error('[Bridge] Không có URL'); return; }
    console.log('[Bridge] 📥 Tải:', filename);
    chrome.runtime.sendMessage({ action: 'download', url, filename, type }, (response) => {
        if (chrome.runtime.lastError) {
            window.dispatchEvent(new CustomEvent('__fb_story_download_error', { detail: { error: chrome.runtime.lastError.message } }));
            return;
        }
        if (response?.success) {
            window.dispatchEvent(new CustomEvent('__fb_story_download_success', { detail: { downloadId: response.downloadId, filename } }));
        } else {
            window.dispatchEvent(new CustomEvent('__fb_story_download_error', { detail: { error: response?.error || 'Tải thất bại' } }));
        }
    });
});

// ========== PHẦN 2: XỬ LÝ YÊU CẦU TỪ POPUP ==========
const pendingRequests = new Map();

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getCurrentStory') {
        const requestId = Date.now() + '_' + Math.random();
        const handleResponse = (e) => {
            const timeout = pendingRequests.get(requestId);
            if (timeout) { clearTimeout(timeout); pendingRequests.delete(requestId); }
            window.removeEventListener('__fb_story_media_response', handleResponse);
            sendResponse(e.detail || null);
        };
        const timeoutId = setTimeout(() => {
            window.removeEventListener('__fb_story_media_response', handleResponse);
            pendingRequests.delete(requestId);
            sendResponse({ error: 'Timeout', url: null, type: null });
        }, 3000);
        pendingRequests.set(requestId, timeoutId);
        window.addEventListener('__fb_story_media_response', handleResponse);
        window.dispatchEvent(new CustomEvent('__fb_story_get_media'));
        return true;
    }
    if (request.action === 'checkStatus') {
        sendResponse({ status: 'ready', timestamp: Date.now() });
        return true;
    }
});

// ========== PHẦN 3: RELAY getURL (backup) ==========
window.addEventListener('__get_extension_resource', (event) => {
    const { path, requestId } = event.detail || {};
    if (!path) return;
    try {
        window.postMessage({ type: '__extension_resource_response', requestId, url: chrome.runtime.getURL(path), success: true }, '*');
    } catch (error) {
        window.postMessage({ type: '__extension_resource_response', requestId, url: null, success: false, error: error.message }, '*');
    }
});

window.dispatchEvent(new CustomEvent('__fb_bridge_ready'));
setTimeout(() => {
    window.dispatchEvent(new CustomEvent('__fb_bridge_initialized', { detail: { timestamp: Date.now() } }));
}, 50);

console.log('[Bridge] ✅ Sẵn sàng');