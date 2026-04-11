// background.js
console.log('🔧 Background service worker đã khởi động');

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'download') {
        const { url, filename } = request;

        if (!url || !url.startsWith('http')) {
            sendResponse({ success: false, error: 'Invalid URL' });
            return true;
        }

        console.log('⬇️ Tải:', filename, '|', url.substring(0, 80));

        chrome.downloads.download({
            url: url,
            filename: 'Facebook Stories/' + filename,
            saveAs: false,
            conflictAction: 'uniquify'
            // Không set headers — chrome.downloads tự gửi cookie của browser
        }, (downloadId) => {
            if (chrome.runtime.lastError) {
                console.error('❌ Lỗi:', chrome.runtime.lastError.message);
                sendResponse({ success: false, error: chrome.runtime.lastError.message });
            } else {
                console.log('✅ downloadId:', downloadId);
                sendResponse({ success: true, downloadId });
            }
        });

        return true;
    }
});