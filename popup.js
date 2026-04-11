// popup.js
document.addEventListener('DOMContentLoaded', () => {
    const downloadBtn = document.getElementById('downloadCurrentBtn');
    const statusDot    = document.getElementById('statusDot');
    const statusText   = document.getElementById('statusText');
    const stealthToggle = document.getElementById('stealthToggle');

    // ── Kiểm tra tab Facebook ──
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const isFacebook = tabs[0]?.url?.includes('facebook.com');

        if (!isFacebook) {
            if (statusDot)  statusDot.className = 'status-dot off';
            if (statusText) statusText.textContent = 'Chưa mở Facebook';
            if (downloadBtn) {
                downloadBtn.disabled = true;
                downloadBtn.textContent = '⬇ Tải story đang xem';
            }
        }
    });

    // ── Toggle ẩn danh ──
    if (stealthToggle) {
        chrome.storage.local.get(['stealthMode'], (result) => {
            const enabled = result.stealthMode !== false;
            stealthToggle.checked = enabled;
            updateStatusUI(enabled);
        });

        stealthToggle.addEventListener('change', () => {
            const enabled = stealthToggle.checked;
            chrome.storage.local.set({ stealthMode: enabled });
            updateStatusUI(enabled);
        });
    }

    function updateStatusUI(enabled) {
        if (!statusDot || !statusText) return;
        if (enabled) {
            statusDot.className = 'status-dot';
            statusText.textContent = 'Ẩn danh đang bật';
        } else {
            statusDot.className = 'status-dot off';
            statusText.textContent = 'Ẩn danh đã tắt';
        }
    }

    // ── Nút tải story ──
    if (downloadBtn) {
        downloadBtn.addEventListener('click', () => {
            chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
                if (!tabs[0]?.url?.includes('facebook.com')) {
                    alert('Vui lòng mở Facebook và xem một story trước!');
                    return;
                }

                downloadBtn.textContent = '⏳ Đang tìm...';
                downloadBtn.disabled = true;

                chrome.tabs.sendMessage(tabs[0].id, { action: 'getCurrentStory' }, (response) => {
                    if (chrome.runtime.lastError) {
                        console.error('Lỗi:', chrome.runtime.lastError);
                        alert('Không thể kết nối.\nHãy reload trang Facebook và thử lại.');
                        reset();
                        return;
                    }

                    if (response?.url) {
                        const ext = response.type === 'video' ? 'mp4' : 'jpg';
                        const filename = `facebook_story_${Date.now()}.${ext}`;

                        chrome.runtime.sendMessage(
                            { action: 'download', url: response.url, filename, type: response.type },
                            (res) => {
                                if (res?.success) {
                                    downloadBtn.textContent = 'Đang tải!';
                                } else {
                                    alert('Lỗi tải: ' + (res?.error || 'Unknown error'));
                                }
                                setTimeout(reset, 2000);
                            }
                        );
                    } else {
                        alert('Không tìm thấy story nào đang mở!\nHãy mở một story trước.');
                        reset();
                    }
                });
            });
        });
    }

    function reset() {
        if (downloadBtn) {
            downloadBtn.textContent = '⬇ Tải story đang xem';
            downloadBtn.disabled = false;
        }
    }
});