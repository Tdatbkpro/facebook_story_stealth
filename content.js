// content.js — MAIN world
// Chức năng: 1) Tải story/reel video+ảnh  2) React emoji story  3) Chặn "đã xem"

// ========== KẾT NỐI BRIDGE ==========
window.dispatchEvent(new CustomEvent('__fb_story_ready', { detail: { timestamp: Date.now() } }));
window.addEventListener('__fb_bridge_ready', () => console.log('%c🔗 Bridge sẵn sàng!', 'color:#4CAF50'));
window.addEventListener('__fb_bridge_initialized', (e) => console.log('%c✅ Bridge khởi tạo:', 'color:#4CAF50', e.detail));
window.addEventListener('__fb_story_download_success', (e) => console.log('%c🎉 Download OK!', 'color:green', e.detail));
window.addEventListener('__fb_story_download_error', (e) => console.error('%c❌ Download lỗi:', 'color:red', e.detail));
// Đảm bảo chrome API có sẵn
const extensionAPI = typeof chrome !== 'undefined' ? chrome : browser;

// ========== INJECT CSS CHO EMOJI UI ==========
(function injectEmojiCSS() {
    if (document.getElementById('__fb_story_tool_css')) return;
    const style = document.createElement('style');
    style.id = '__fb_story_tool_css';
    style.textContent = `
        .btn-react {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 36px;
            height: 36px;
            border-radius: 50%;
            background: #3a3b3c;
            border: 1.5px solid #474747;
            cursor: pointer;
            transition: all 0.2s;
            flex-shrink: 0;
            position: relative;
            user-select: none;
        }
        .btn-react:hover {
            background: #4a4b4c;
        }
        .btn-react .icon {
            pointer-events: none;
        }
        .update-badge {
            position: absolute;
            top: -3px;
            right: -3px;
            width: 10px;
            height: 10px;
            background: #e74c3c;
            border-radius: 50%;
            border: 2px solid #18191a;
        }
        .more-reactions {
            display: flex;
            align-items: center;
            position: relative;
        }
        .menu-container {
            display: none;
            flex-direction: column;
            position: absolute;
            bottom: 50px;
            left: 50%;
            transform: translateX(-50%);
            background: #242526;
            border-radius: 12px;
            padding: 8px;
            width: 320px;
            max-height: 400px;
            box-shadow: 0 8px 24px rgba(0,0,0,0.5);
            z-index: 9999;
            border: 1px solid #3a3b3c;
        }
        .menu-container.show {
            display: flex;
        }
        .emoji-search {
            width: 100%;
            background: #3a3b3c;
            border: none;
            border-radius: 20px;
            padding: 6px 12px 6px 32px;
            color: #e4e6eb;
            font-size: 13px;
            outline: none;
            box-sizing: border-box;
        }
        .emoji-search::placeholder { color: #8a8d91; }
        .emoji-search-icon {
            position: absolute;
            left: 10px;
            top: 50%;
            transform: translateY(-50%);
            color: #8a8d91;
            pointer-events: none;
            display: flex;
            align-items: center;
        }
        .emoji-group {
            list-style: none;
            padding: 0;
            margin: 6px 0 0 0;
            display: grid;
            grid-template-columns: repeat(8, 1fr);
            gap: 2px;
            overflow-y: auto;
            max-height: 280px;
            scrollbar-width: thin;
            scrollbar-color: #555 transparent;
        }
        .emoji-group::-webkit-scrollbar { width: 4px; }
        .emoji-group::-webkit-scrollbar-thumb { background: #555; border-radius: 4px; }
        .emoji-category-header {
            grid-column: 1 / -1;
            font-size: 11px;
            font-weight: 600;
            color: #8a8d91;
            padding: 6px 4px 2px;
            text-transform: uppercase;
            letter-spacing: 0.5px;
        }
        .emoji {
            display: flex;
            align-items: center;
            justify-content: center;
            width: 38px;
            height: 38px;
            border-radius: 8px;
            cursor: pointer;
            transition: all 0.15s ease;
        }
        .emoji:hover {
            background: rgba(255,255,255,0.12);
            transform: scale(1.2);
        }
        .emoji-image {
            width: 28px;
            height: 28px;
            object-fit: contain;
            pointer-events: none; /* để click vào li thay vì img */
        }
        .emoji-appear {
            animation: emojiPop 0.15s ease;
        }
        @keyframes emojiPop {
            from { opacity: 0; transform: scale(0.7); }
            to { opacity: 1; transform: scale(1); }
        }
        .info-emoji {
            position: fixed;
            background: rgba(0,0,0,0.85);
            color: #fff;
            padding: 4px 8px;
            border-radius: 6px;
            font-size: 11px;
            white-space: nowrap;
            pointer-events: none;
            z-index: 99999;
            opacity: 0;
            transform: translateY(6px);
            transition: opacity 0.15s, transform 0.15s;
        }
        .emoji-category-tabs {
            display: flex;
            justify-content: space-around;
            border-top: 1px solid #3a3b3c;
            padding-top: 6px;
            margin-top: 4px;
            gap: 2px;
        }
        .emoji-category-tab {
            background: none;
            border: none;
            cursor: pointer;
            padding: 4px 6px;
            border-radius: 6px;
            color: #8a8d91;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: background 0.15s, color 0.15s;
        }
        .emoji-category-tab:hover,
        .emoji-category-tab.active {
            background: rgba(255,255,255,0.1);
            color: #e4e6eb;
        }
        .empty-recent {
            grid-column: 1 / -1;
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 16px;
            color: #8a8d91;
            gap: 4px;
            font-size: 12px;
        }
        .empty-recent p { margin: 0; font-weight: 600; color: #b0b3b8; }
        .empty-recent span { margin: 0; font-size: 11px; }
        .toast {
            position: fixed;
            right: 20px;
            background: #242526;
            color: #e4e6eb;
            padding: 10px 16px;
            border-radius: 8px;
            font-size: 13px;
            z-index: 99999;
            box-shadow: 0 4px 12px rgba(0,0,0,0.4);
            min-width: 200px;
            max-width: 320px;
            overflow: hidden;
            transition: opacity 0.3s, bottom 0.3s;
            border-left: 3px solid #555;
        }
        .toast.success { border-left-color: #4caf50; }
        .toast.error { border-left-color: #f44336; }
        .toast.loading { border-left-color: #2196f3; }
        .progress-bar {
            position: absolute;
            bottom: 0; left: 0;
            height: 3px;
            width: 100%;
            background: rgba(255,255,255,0.3);
            transition: width 3s linear;
        }
    `;
    // ========== ĐỌC TRẠNG THÁI STEALTH MODE ==========
    
    (document.head || document.documentElement).appendChild(style);
})();

// ========== EMOJI REACT ==========
var EMOJI_LIST = null;
var FB_CLASSES = null;
var toasts = [];
var storyState = false;

// ========== NHẬN RESOURCE URLs TỪ BRIDGE QUA postMessage ==========
// Bridge (ISOLATED world) không thể set window property trong MAIN world trực tiếp
// và CSP của Facebook block script inject — postMessage là cách DUY NHẤT hoạt động
let _resourceUrls = null;
let stealthModeEnabled = true; 
window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    
    // Nhận URLs và stealth mode ban đầu
    if (e.data?.type === '__EXT_RESOURCE_URLS__' && e.data.urls) {
        _resourceUrls = e.data.urls;
        stealthModeEnabled = e.data.stealthMode !== false;
        console.log('[MAIN] ✅ Nhận resource URLs từ bridge');
        console.log('[MAIN] 🕵️ Stealth mode:', stealthModeEnabled ? 'ENABLED' : 'DISABLED');
        
        if (!document.getElementsByClassName('btn-react').length) {
            loadEmojis();
        }
    }
    
    // Nhận thay đổi stealth mode từ bridge
    if (e.data?.type === '__STEALTH_MODE_CHANGE__') {
        stealthModeEnabled = e.data.stealthMode !== false;
        console.log('[MAIN] 🕵️ Stealth mode changed to:', stealthModeEnabled ? 'ENABLED' : 'DISABLED');
    }
});
// ========== LOAD EMOJIS ==========
let _loadEmojisRunning = false;
// Sửa lại loadEmojis - CHỈ DÙNG LOCAL FILE
async function loadEmojis() {
    if (_loadEmojisRunning) return;
    if (EMOJI_LIST && FB_CLASSES) { 
        if (document.getElementsByClassName('btn-react').length === 0) {
            loadModal(EMOJI_LIST);
        }
        return; 
    }
    if (!_resourceUrls) return;

    _loadEmojisRunning = true;
    try {
        if (!FB_CLASSES) {
            // Dùng URL từ bridge (đã là local URL)
            const r = await fetch(_resourceUrls.facebookJson);
            if (r.ok) {
                const text = await r.text();
                // Kiểm tra nếu response là HTML (lỗi)
                if (text.trim().startsWith('<')) {
                    console.error('[MAIN] Got HTML instead of JSON');
                    throw new Error('Invalid response');
                }
                FB_CLASSES = JSON.parse(text);
                console.log('[MAIN] ✅ facebook.json loaded');
            } else {
                console.error('[MAIN] facebook.json HTTP', r.status);
            }
        }
        
        if (!EMOJI_LIST) {
            const r = await fetch(_resourceUrls.emojisJson);
            if (r.ok) {
                const text = await r.text();
                if (text.trim().startsWith('<')) {
                    console.error('[MAIN] Got HTML instead of JSON');
                    throw new Error('Invalid response');
                }
                EMOJI_LIST = JSON.parse(text);
                console.log('[MAIN] ✅ emojis.json loaded');
            }
        }
        
        if (FB_CLASSES && EMOJI_LIST) {
            if (document.getElementsByClassName('btn-react').length === 0) {
                loadModal(EMOJI_LIST);
            }
        }
    } catch (e) {
        console.error('[MAIN] loadEmojis error:', e.message);
    }
    _loadEmojisRunning = false;
}
function getEmojiName(emoji) {
    if (emoji.name) return emoji.name;
    const parts = emoji.url.split('/');
    const fileName = parts[parts.length - 1];
    return fileName.split('_')[0].replace(/-/g, ' ');
}

function checkUpdate(btnReact) {
    // Chỉ kiểm tra version từ local manifest, không fetch GitHub (CSP block)
    try {
        const currentVersion = chrome?.runtime?.getManifest?.()?.version;
        if (!currentVersion) return;
        // Placeholder — có thể thêm update check qua background nếu cần
    } catch (e) {}
}

function loadModal(EMOJI_DATA) {
    if (!FB_CLASSES) return;
    const fb_dtsg = getFbdtsg();
    const user_id = getUserId();
    const categories = getCategoriesFromData(EMOJI_DATA);
    const allEmojis = getAllEmojisFromData(EMOJI_DATA);

    const btnReact = document.createElement('div');
    btnReact.setAttribute('class', 'btn-react');
    btnReact.innerHTML = `<svg class="icon" width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><line x1="12" y1="4" x2="12" y2="20" stroke="white" stroke-width="3" stroke-linecap="round"></line><line x1="4" y1="12" x2="20" y2="12" stroke="white" stroke-width="3" stroke-linecap="round"></line></svg>`;

    const emojiGroup = document.createElement('ul');
    emojiGroup.setAttribute('class', 'emoji-group');
    const menuContainer = document.createElement('div');
    menuContainer.setAttribute('class', 'menu-container');
    let timeout;

    btnReact.addEventListener('mouseover', () => { btnReact.style.scale = '1.2'; btnReact.style.border = '1.5px solid white'; menuContainer.classList.add('show'); rotateIcon(45); clearTimeout(timeout); });
    btnReact.addEventListener('mouseout', () => { timeout = setTimeout(() => { if (!menuContainer.matches(':hover')) menuContainer.classList.remove('show'); rotateIcon(0); btnReact.style.border = '1.5px solid #474747'; }, 500); btnReact.style.scale = '1'; });
    menuContainer.addEventListener('mouseover', () => clearTimeout(timeout));
    menuContainer.addEventListener('mouseout', () => { timeout = setTimeout(() => { menuContainer.classList.remove('show'); btnReact.style.border = '1.5px solid #474747'; rotateIcon(0); }, 500); btnReact.style.scale = '1'; });
    function rotateIcon(degrees) { const icon = btnReact.querySelector('.icon'); icon.style.transition = 'transform 0.5s'; icon.style.transform = `rotate(${degrees}deg)`; }

    const categoryNames = ['Recent', 'people', 'nature', 'foods', 'activity', 'places', 'objects', 'symbols', 'flags'];
    const categoryLabels = ['Recent', 'Smileys & People', 'Animals & Nature', 'Food & Drink', 'Activity', 'Travel & Places', 'Objects', 'Symbols', 'Flags'];
    const categoryIconsSVG = {
        'Recent': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.5-13H11v6l5.2 3.2.8-1.3-4.5-2.7V7z"/></svg>',
        'people': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="15.5" cy="9.5" r="1.5"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8 0-.29.02-.58.05-.86 2.36-1.05 4.23-2.98 5.21-5.37C11.07 8.33 14.05 10 17.42 10c.78 0 1.53-.09 2.25-.26.21.71.33 1.47.33 2.26 0 4.41-3.59 8-8 8z"/></svg>',
        'nature': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><circle cx="4.5" cy="9.5" r="2.5"/><circle cx="9" cy="5.5" r="2.5"/><circle cx="15" cy="5.5" r="2.5"/><circle cx="19.5" cy="9.5" r="2.5"/><path d="M17.34 14.86c-.87-1.02-1.6-1.89-2.48-2.91-.46-.54-1.05-1.08-1.75-1.32-.11-.04-.22-.07-.33-.09-.25-.04-.52-.04-.78-.04s-.53 0-.79.05c-.11.02-.22.05-.33.09-.7.24-1.28.78-1.75 1.32-.87 1.02-1.6 1.89-2.48 2.91-1.31 1.31-2.92 2.76-2.62 4.79.29 1.02 1.02 2.03 2.33 2.32.73.15 3.06-.44 5.54-.44h.18c2.48 0 4.81.58 5.54.44 1.31-.29 2.04-1.31 2.33-2.32.31-2.04-1.3-3.49-2.61-4.8z"/></svg>',
        'foods': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M8.1 13.34l2.83-2.83L3.91 3.5c-1.56 1.56-1.56 4.09 0 5.66l4.19 4.18zm6.78-1.81c1.53.71 3.68.21 5.27-1.38 1.91-1.91 2.28-4.65.81-6.12-1.46-1.46-4.20-1.10-6.12.81-1.59 1.59-2.09 3.74-1.38 5.27L3.7 19.87l1.41 1.41L12 14.41l6.88 6.88 1.41-1.41L13.41 13l1.47-1.47z"/></svg>',
        'activity': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.42 0-8-3.58-8-8 0-1.85.63-3.55 1.69-4.9l5.31 5.31c.31.31.85.09.85-.36V6c0-.28.22-.5.5-.5s.5.22.5.5v8c0 .28.22.5.5.5s.5-.22.5-.5v-4c0-.28.22-.5.5-.5s.5.22.5.5v4c0 .28.22.5.5.5s.5-.22.5-.5v-2c0-.28.22-.5.5-.5s.5.22.5.5v6.48c0 .31.13.61.36.83l1.31 1.31C16.55 19.37 14.85 20 13 20h-1z"/></svg>',
        'places': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M20.56 3.91c.59.59.59 1.54 0 2.12l-3.89 3.89 2.12 9.19-1.41 1.42-3.88-7.43L9.6 17l.36 2.47-1.07 1.06-1.76-3.18-3.19-1.77L5 14.5l2.5.37 3.88-3.89-7.42-3.88 1.41-1.41 9.19 2.12 3.89-3.89c.56-.58 1.56-.58 2.11 0z"/></svg>',
        'objects': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 22c1.1 0 2-.9 2-2h-4c0 1.1.89 2 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>',
        'symbols': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>',
        'flags': '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M14.4 6L14 4H5v17h2v-7h5.6l.4 2h7V6z"/></svg>'
    };

    const searchContainer = document.createElement('div');
    searchContainer.style.cssText = 'position:relative;width:100%';
    const searchIcon = document.createElement('div');
    searchIcon.setAttribute('class', 'emoji-search-icon');
    searchIcon.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>';
    const searchBox = document.createElement('input');
    searchBox.setAttribute('type', 'text');
    searchBox.setAttribute('class', 'emoji-search');
    searchBox.setAttribute('placeholder', 'Search emoji');
    searchContainer.appendChild(searchIcon);
    searchContainer.appendChild(searchBox);

    const renderAllEmojis = () => {
        emojiGroup.innerHTML = '';
        categoryNames.forEach((catName, index) => {
            const emojisInCategory = categories[catName] || [];
            const categoryHeader = document.createElement('div');
            categoryHeader.setAttribute('class', 'emoji-category-header');
            categoryHeader.setAttribute('data-category', catName);
            categoryHeader.textContent = categoryLabels[index];
            emojiGroup.appendChild(categoryHeader);
            if (emojisInCategory.length > 0) {
                groupEmoji(fb_dtsg, user_id, emojiGroup, emojisInCategory);
            } else if (catName === 'Recent') {
                const emptyRecent = document.createElement('div');
                emptyRecent.setAttribute('class', 'empty-recent');
                emptyRecent.innerHTML = `<svg viewBox="0 0 24 24" width="32" height="32" fill="#666"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm.5-13H11v6l5.2 3.2.8-1.3-4.5-2.7V7z"/></svg><p>No emoji used yet</p><span>Emoji you use will appear here</span>`;
                emojiGroup.appendChild(emptyRecent);
            }
        });
    };

    let isSearching = false, searchTimeout = null;
    searchBox.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase().trim();
        if (searchTimeout) clearTimeout(searchTimeout);
        if (!searchTerm) { isSearching = false; renderAllEmojis(); return; }
        searchTimeout = setTimeout(() => {
            isSearching = true;
            emojiGroup.innerHTML = '';
            const searchHeader = document.createElement('div');
            searchHeader.setAttribute('class', 'emoji-category-header');
            searchHeader.textContent = 'Search Results';
            emojiGroup.appendChild(searchHeader);
            const searchResults = allEmojis.filter(emoji => {
                const emojiName = getEmojiName(emoji).toLowerCase();
                return emojiName.includes(searchTerm) || emoji.value.includes(searchTerm);
            });
            if (searchResults.length > 0) {
                groupEmoji(fb_dtsg, user_id, emojiGroup, searchResults.slice(0, 100));
                if (searchResults.length > 100) {
                    const moreInfo = document.createElement('div');
                    moreInfo.style.cssText = 'text-align:center;padding:10px;color:#999;grid-column:1/-1;font-size:12px';
                    moreInfo.textContent = `Showing 100/${searchResults.length} results.`;
                    emojiGroup.appendChild(moreInfo);
                }
            } else {
                emojiGroup.innerHTML += '<div style="text-align:center;padding:20px;color:#999;grid-column:1/-1">No results found</div>';
            }
        }, 300);
    });

    const categoryTabs = document.createElement('div');
    categoryTabs.setAttribute('class', 'emoji-category-tabs');
    categoryNames.forEach((catName, index) => {
        const tab = document.createElement('button');
        tab.setAttribute('class', 'emoji-category-tab' + (index === 0 ? ' active' : ''));
        tab.setAttribute('data-category', catName);
        tab.innerHTML = categoryIconsSVG[catName];
        tab.title = categoryLabels[index];
        tab.addEventListener('click', () => {
            if (isSearching) { searchBox.value = ''; isSearching = false; renderAllEmojis(); }
            categoryTabs.querySelectorAll('.emoji-category-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            const header = emojiGroup.querySelector(`[data-category="${catName}"]`);
            if (header) header.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        categoryTabs.appendChild(tab);
    });

    renderAllEmojis();

    emojiGroup.addEventListener('scroll', () => {
        if (isSearching) return;
        const headers = emojiGroup.querySelectorAll('.emoji-category-header');
        const scrollTop = emojiGroup.scrollTop;
        headers.forEach((header, index) => {
            const headerTop = header.offsetTop - emojiGroup.offsetTop;
            const nextHeaderTop = headers[index + 1] ? headers[index + 1].offsetTop - emojiGroup.offsetTop : emojiGroup.scrollHeight;
            if (scrollTop >= headerTop - 10 && scrollTop < nextHeaderTop - 10) {
                const catName = header.getAttribute('data-category');
                categoryTabs.querySelectorAll('.emoji-category-tab').forEach(t => t.classList.remove('active'));
                const activeTab = categoryTabs.querySelector(`[data-category="${catName}"]`);
                if (activeTab) activeTab.classList.add('active');
            }
        });
    });

    menuContainer.appendChild(searchContainer);
    menuContainer.appendChild(emojiGroup);
    menuContainer.appendChild(categoryTabs);

    const moreReactions = document.createElement('div');
    moreReactions.setAttribute('class', 'more-reactions');
    moreReactions.appendChild(btnReact);
    moreReactions.appendChild(menuContainer);

    const injectInitialMoreReactions = () => {
        if (!FB_CLASSES) return false;
        const storiesFooter = document.querySelector(`.${FB_CLASSES.storiesFooter.split(' ').join('.')}`);
        if (!storiesFooter) return false;
        const defaultReactions = Array.from(storiesFooter.querySelectorAll(`.${FB_CLASSES.defaultReactions.split(' ').join('.')}`)).find(el => el.offsetWidth === 336);
        if (!defaultReactions) return false;
        const container = defaultReactions.parentElement;
        if (container) { container.style.display = 'flex'; container.style.flexWrap = 'nowrap'; container.style.alignItems = 'center'; container.style.justifyContent = 'center'; }
        if (!storiesFooter.querySelector('.more-reactions')) { defaultReactions.insertAdjacentElement('afterend', moreReactions); return true; }
        return false;
    };
    console.log('Full EMOJI_DATA:', EMOJI_DATA);
    console.log('Categories:', EMOJI_DATA.categories);
    console.log('First category:', EMOJI_DATA.categories?.[0]);
    console.log('First emoji:', EMOJI_DATA.categories?.[0]?.emojis?.[0]);
    const timeoutCheckStoriesFooter = setInterval(() => { if (injectInitialMoreReactions()) clearInterval(timeoutCheckStoriesFooter); }, 100);
}

(function () {
    'use strict';
    function injectMoreReactions(moreReactions) {
        if (!FB_CLASSES) return false;
        const storiesFooter = document.querySelector(`.${FB_CLASSES.storiesFooter.split(' ').join('.')}`);
        if (!storiesFooter) return false;
        const defaultReactions = Array.from(storiesFooter.querySelectorAll(`.${FB_CLASSES.defaultReactions.split(' ').join('.')}`)).find(el => el.offsetWidth === 336);
        const container = defaultReactions?.parentElement;
        if (container) { container.style.display = 'flex'; container.style.flexWrap = 'nowrap'; container.style.alignItems = 'center'; container.style.justifyContent = 'center'; }
        if (!defaultReactions) {
            if (moreReactions.parentElement) { moreReactions.parentElement.removeChild(moreReactions); }
            return false;
        }
        const currentMoreReactions = storiesFooter.querySelector('.more-reactions');
        if (currentMoreReactions) {
            if (currentMoreReactions.previousElementSibling !== defaultReactions) defaultReactions.insertAdjacentElement('afterend', currentMoreReactions);
        } else {
            defaultReactions.insertAdjacentElement('afterend', moreReactions);
        }
        return true;
    }
    function setupContentEditableTracking() {
        if (!document.body) return; // Guard: body chưa tồn tại
        const moreReactions = document.querySelector('.more-reactions');
        if (!moreReactions) return;
        const observer = new MutationObserver(() => injectMoreReactions(moreReactions));
        observer.observe(document.body, { childList: true, subtree: true });
    }
    window.addEventListener('load', setupContentEditableTracking);

    function initObserver() {
        if (!document.body) return;
        const observer = new MutationObserver(() => {
            if (document.body) setupContentEditableTracking();
        });
        observer.observe(document.body, { childList: true, subtree: true });
    }

    if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        observeNewVideos();
        setInterval(checkAndUpdateButton, 800);
        });
    } else {
        observeNewVideos();
        setInterval(checkAndUpdateButton, 800);
    }
})();

function getButton() {
    if (!FB_CLASSES) return null;
    const buttons = document.querySelectorAll('[role="button"]');
    const matched = Array.from(buttons).filter(button => button.querySelector(`div.${FB_CLASSES.buttonDiv.split(' ').join('.')}`));
    return matched[1] || null;
}
function getCategoriesFromData(emojiData) {
    const categories = { 'Recent': [] };
    const emojiHistory = JSON.parse(localStorage.getItem('emojiHistory') || '[]');
    const allEmojis = getAllEmojisFromData(emojiData);
    categories['Recent'] = emojiHistory.map(h => allEmojis.find(e => e.value === h.value) || h).filter(e => e?.url).slice(0, 30);
    if (emojiData.categories && Array.isArray(emojiData.categories)) {
        emojiData.categories.forEach(cat => { categories[cat.id] = cat.emojis || []; });
    } else if (Array.isArray(emojiData)) {
        categories['people'] = emojiData;
    }
    return categories;
}
function getAllEmojisFromData(emojiData) {
    let all = [];
    if (emojiData.categories && Array.isArray(emojiData.categories)) {
        emojiData.categories.forEach(cat => { if (cat.emojis) all = all.concat(cat.emojis); });
    } else if (Array.isArray(emojiData)) { all = emojiData; }
    return all;
}
function groupEmoji(fb_dtsg, user_id, emojiGroup, emojiList) {
    let tooltipTimeout;
    const svgPath = FB_CLASSES?.svgPath;
    
    emojiList.forEach(emoji => {
        const emojiLi = document.createElement('li');
        emojiLi.setAttribute('class', 'emoji');
        emojiLi.setAttribute('value', emoji.value);
        
        // === THAY ĐỔI CHÍNH: DÙNG TEXT EMOJI, KHÔNG DÙNG ẢNH ===
        emojiLi.textContent = emoji.value;
        emojiLi.style.fontSize = '32px';
        emojiLi.style.width = '40px';
        emojiLi.style.height = '40px';
        emojiLi.style.display = 'flex';
        emojiLi.style.alignItems = 'center';
        emojiLi.style.justifyContent = 'center';
        emojiLi.style.cursor = 'pointer';
        emojiLi.style.transition = 'transform 0.2s';
        
        // Tooltip
        const tooltip = document.createElement('div');
        tooltip.classList.add('info-emoji');
        tooltip.textContent = getEmojiName(emoji);
        
        // Mouse events
        emojiLi.addEventListener('mouseenter', () => {
            emojiLi.style.transform = 'scale(1.2)';
            const stopButton = getButton();
            if (stopButton && svgPath && !storyState) {
                const svgCheck = document.querySelector(svgPath);
                if (!svgCheck) { stopButton.click(); storyState = true; }
            }
            tooltipTimeout = setTimeout(() => { 
                tooltip.style.opacity = '1'; 
                tooltip.style.transform = 'translateY(0)'; 
            }, 500);
            document.body.appendChild(tooltip);
            const rect = emojiLi.getBoundingClientRect();
            const tooltipRect = tooltip.getBoundingClientRect();
            let left = rect.left + window.pageXOffset + (rect.width / 2) - (tooltipRect.width / 2);
            let top = rect.bottom + window.pageYOffset + 5;
            tooltip.style.left = `${left}px`;
            tooltip.style.top = `${top}px`;
            if (left + tooltipRect.width > window.innerWidth) 
                tooltip.style.left = `${window.innerWidth - tooltipRect.width - 10}px`;
            if (top + tooltipRect.height > window.innerHeight) 
                tooltip.style.top = `${rect.top + window.pageYOffset - tooltipRect.height - 5}px`;
        });
        
        emojiLi.addEventListener('mouseleave', () => {
            emojiLi.style.transform = 'scale(1)';
            clearTimeout(tooltipTimeout);
            tooltip.style.opacity = '0';
            tooltip.style.transform = 'translateY(10px)';
            setTimeout(() => { if (tooltip.parentElement) tooltip.parentElement.removeChild(tooltip); }, 200);
        });
        
        emojiLi.onclick = async function () {
            emojiLi.style.backgroundColor = 'rgba(165,165,165,0.9)';
            emojiLi.style.borderRadius = '8px';
            setTimeout(() => { 
                emojiLi.style.backgroundColor = ''; 
            }, 200);
            const storyId = getStoryId();
            try { 
                saveEmojiToHistory(emoji.value, emoji.url, emoji.name); 
                await reactStory(user_id, fb_dtsg, storyId, emoji.value); 
            } catch (e) { console.error(e); }
        };
        
        emojiGroup.appendChild(emojiLi);
    });
    
    // Resume story khi rời menu
    const handleMouseLeave = () => {
        const playButton = getButton();
        if (playButton && storyState && svgPath) { 
            const svgCheck = document.querySelector(svgPath); 
            if (svgCheck) { playButton.click(); storyState = false; }
        }
    };
    emojiGroup.addEventListener('mouseleave', handleMouseLeave);
}
function saveEmojiToHistory(emojiValue, emojiImageUrl, emojiName = null) {
    let history = JSON.parse(localStorage.getItem('emojiHistory') || '[]');
    const emoji = { value: emojiValue, url: emojiImageUrl };
    if (emojiName) emoji.name = emojiName;
    const idx = history.findIndex(item => item.value === emojiValue);
    if (idx !== -1) history.splice(idx, 1);
    history.unshift(emoji);
    if (history.length > 30) history.pop();
    localStorage.setItem('emojiHistory', JSON.stringify(history));
}

// showToast — an toàn với document.body chưa sẵn
function showToast(message, type = 'info') {
    if (!document.body) return { dataset: { loadingId: '' } };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    if (type === 'loading') toast.dataset.loadingId = `loading-${Date.now()}`;
    if (type !== 'loading') {
        const progressBar = document.createElement('div');
        progressBar.className = 'progress-bar';
        toast.appendChild(progressBar);
        setTimeout(() => { progressBar.style.width = '0%'; }, 100);
    }
    document.body.appendChild(toast);
    toasts.push(toast);
    updateToastPositions();
    if (type !== 'loading') setTimeout(() => removeToast(toast), 3000);
    return toast;
}
function updateToastPositions() { toasts.forEach((toast, i) => { toast.style.bottom = `${20 + i * 50}px`; }); }
function removeToast(toast) {
    toast.style.opacity = '0';
    setTimeout(() => { toast.remove(); toasts = toasts.filter(t => t !== toast); updateToastPositions(); }, 500);
}
function updateToast(loadingId, newMessage, newType) {
    const t = toasts.find(t => t.dataset?.loadingId === loadingId);
    if (t) {
        t.textContent = newMessage;
        t.className = `toast ${newType}`;
        delete t.dataset.loadingId;
        const pb = document.createElement('div');
        pb.className = 'progress-bar';
        t.appendChild(pb);
        setTimeout(() => { pb.style.width = '0%'; }, 100);
        setTimeout(() => removeToast(t), 3000);
    }
}
function getStoryId() {
    if (!FB_CLASSES) return '';
    const htmlStory = document.getElementsByClassName(FB_CLASSES.htmlStory);
    return htmlStory[htmlStory.length - 1]?.getAttribute('data-id') || '';
}
function getFbdtsg() {
    const m = /"DTSGInitialData",\[],{"token":"(.+?)"/gm.exec(document.documentElement.innerHTML);
    return m ? m[1] : '';
}
function getLsd() {
    const html = document.documentElement.innerHTML;
    let m = /name=\"lsd\" value=\"([^\"]+)\"/m.exec(html);
    if (m) return m[1];
    m = /\["LSD",\[],\{"token":"(.+?)"\}\]/m.exec(html);
    return m ? m[1] : '';
}
function getXFbLsd() {
    const html = document.documentElement.innerHTML;
    let m = /"token"\s*:\s*"([A-Za-z0-9\-_]+)"\s*,\s*"name"\s*:\s*"x-fb-lsd"/m.exec(html);
    if (m) return m[1];
    m = /\["X_FB_LSD",\[],\{"token":"(.+?)"\}\]/m.exec(html);
    return m ? m[1] : '';
}
function getAsbdId() {
    const m = /"ASBD_ID"\s*:\s*"?(\d+)"?/m.exec(document.documentElement.innerHTML);
    return m ? m[1] : '';
}
function getJazoest(fb_dtsg) {
    if (!fb_dtsg) return '';
    let sum = 0;
    for (let i = 0; i < fb_dtsg.length; i++) sum += fb_dtsg.charCodeAt(i);
    return '2' + sum;
}
function getSpinR() { const m = /"__spin_r":(\d+)/m.exec(document.documentElement.innerHTML); return m ? m[1] : ''; }
function getSpinB() { const m = /"__spin_b":"([^"]+)"/m.exec(document.documentElement.innerHTML); return m ? m[1] : ''; }
function getSpinT() { const m = /"__spin_t":(\d+)/m.exec(document.documentElement.innerHTML); return m ? m[1] : ''; }
function getUserId() { const m = /c_user=(\d+);/gm.exec(document.cookie); return m ? m[1] : ''; }

let lastReactStoryAt = 0;
async function reactStory(user_id, fb_dtsg, story_id, message) {
    return new Promise(async (resolve, reject) => {
        const now = Date.now();
        if (now - lastReactStoryAt < 250) {
            reject(new Error('RATE_LIMITED_CLIENT'));
            return;
        }
        lastReactStoryAt = now;
        const loadingToast = showToast('Sending request...', 'loading');
        
        // === QUAN TRỌNG: LẤY TOKEN MỚI NHẤT NGAY TRƯỚC KHI GỬI ===
        const freshFbDtsg = getFbdtsg();
        const freshLsd = getLsd();
        const freshSpinR = getSpinR();
        const freshSpinB = getSpinB();
        const freshSpinT = getSpinT();
        
        // Dùng token mới thay vì token cũ
        const finalFbDtsg = freshFbDtsg || fb_dtsg;
        const finalLsd = freshLsd || getLsd();
        
        console.log('[REACT] Using fresh tokens:', {
            fb_dtsg: finalFbDtsg?.substring(0, 30) + '...',
            lsd: finalLsd
        });
        
        const variables = {
            input: {
                attribution_id_v2: `StoriesCometSuspenseRoot.react,comet.stories.viewer,via_extension,${Date.now()},,,,,`,
                lightweight_reaction_actions: {
                    offsets: [0],
                    reaction: message,
                },
                message: message,
                story_id: story_id,
                story_reply_type: 'LIGHT_WEIGHT',
                actor_id: user_id,
                client_mutation_id: String(Math.floor(Math.random() * 1000000)),
            },
        };
        
        const body = new URLSearchParams();
        body.append('av', user_id);
        body.append('__aaid', 0);
        body.append('__user', user_id);
        body.append('__a', 1);
        body.append('__req', '10');
        body.append('__comet_req', '15');
        body.append('fb_dtsg', finalFbDtsg);
        
        const jazoest = getJazoest(finalFbDtsg); if (jazoest) body.append('jazoest', jazoest);
        if (finalLsd) body.append('lsd', finalLsd);
        if (freshSpinR) body.append('__spin_r', freshSpinR);
        if (freshSpinB) body.append('__spin_b', freshSpinB);
        if (freshSpinT) body.append('__spin_t', freshSpinT);
        
        body.append('fb_api_caller_class', 'RelayModern');
        body.append('fb_api_req_friendly_name', 'useStoriesSendReplyMutation');
        body.append('variables', JSON.stringify(variables));
        body.append('server_timestamps', true);
        body.append('doc_id', '9697491553691692');
        
        try {
            const asbd_id = getAsbdId();
            const x_fb_lsd = getXFbLsd();
            
            const response = await fetch('https://www.facebook.com/api/graphql/', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Accept': '*/*',
                    ...(asbd_id ? { 'x-asbd-id': asbd_id } : {}),
                    ...(x_fb_lsd ? { 'x-fb-lsd': x_fb_lsd } : {}),
                    'x-fb-friendly-name': 'useStoriesSendReplyMutation',
                },
                credentials: 'include',
                body,
            });
            
            let resText = await response.text();
            if (resText.startsWith('for (;;);')) {
                resText = resText.substring(9);
            }
            const res = JSON.parse(resText);
            
            if (res.error === 1357004) {
                console.warn('[REACT] Token expired, retrying with fresh tokens...');
                // Thử lại 1 lần với token mới
                return reactStory(user_id, null, story_id, message);
            }
            
            if (res.errors) return reject(res);
            updateToast(loadingToast.dataset.loadingId, `Reacted with ${message}`, 'success');
            resolve(res);
        } catch (error) {
            updateToast(loadingToast.dataset.loadingId, 'Request failed!', 'error');
            reject(error);
        }
    });
}
// ========================================
// DOWNLOAD STORY + REEL
// ========================================
(function () {
    'use strict';
    console.log('%c🚀 Facebook Story/Reel Tool khởi động!', 'color:#4CAF50;font-size:14px;font-weight:bold');

    let blockCount = 0;

    // ── Maps lưu quan hệ video element ↔ CDN URL ──────────────────────────────
    // KEY: video element (WeakMap — tự GC khi element bị xóa)
    // VALUE: { url: string, time: number }
    const videoToCdnMap = new WeakMap();

    // Queue chờ match: mỗi khi CDN URL đến hoặc srcObject được gán,
    // cố ghép chúng trong cửa sổ thời gian 2s
    const pendingCdnQueue   = []; // [{ url, time, used }]
    const pendingSrcQueue   = []; // [{ el, time, matched }]

    // Track context hiện tại để reset đúng lúc
    let lastContext = null; // 'story' | 'reel' | null

    // ── BLOCKED KEYWORDS ──────────────────────────────────────────────────────
    const BLOCKED_KEYWORDS = [
        'storiesUpdateSeenStateMutation', 'StoriesSeenStateMutation',
        'CometStoryViewerSeenStateMutation', 'updateStorySeenState',
        'markStoryAsSeen', 'StoriesUpdateSeenState', 'MarkStorySeen',
    ];
    function shouldBlock(str) {
        if (!str) return false;
        return BLOCKED_KEYWORDS.some(k => str.toLowerCase().includes(k.toLowerCase()));
    }
    function getMutationName(body) {
        try { const n = new URLSearchParams(body).get('fb_api_req_friendly_name'); if (n) return n; } catch (e) {}
        try { const m = body.match(/"fb_api_req_friendly_name"\s*:\s*"([^"]+)"/); if (m) return m[1]; } catch (e) {}
        return body.substring(0, 60);
    }

    // ── EXTRACT VIDEO URL từ JSON ─────────────────────────────────────────────
    function extractVideoUrls(text) {
        if (!text || text.length < 20) return [];
        const patterns = [
            /"playable_url_quality_hd"\s*:\s*"(https:[^"]{10,})"/gi,
            /"playable_url"\s*:\s*"(https:[^"]{10,})"/gi,
            /"browser_native_hd_url"\s*:\s*"(https:[^"]{10,})"/gi,
            /"browser_native_sd_url"\s*:\s*"(https:[^"]{10,})"/gi,
            /"hd_src"\s*:\s*"(https:[^"]+\.mp4[^"]*)"/gi,
            /"sd_src"\s*:\s*"(https:[^"]+\.mp4[^"]*)"/gi,
            /"video_url"\s*:\s*"(https:[^"]+\.mp4[^"]*)"/gi,
            // === THÊM PATTERNS CHO REEL ===
            /"dash_manifest_url"\s*:\s*"(https:[^"]+)"/gi,
            /"progressive_url"\s*:\s*"(https:[^"]+\.mp4[^"]*)"/gi,
            /"url"\s*:\s*"(https:[^"]+\.mp4\?[^"]*)"/gi,
            /"src"\s*:\s*"(https:[^"]+\.mp4[^"]*)"/gi,
            /"video"\s*:\s*\{\s*"url"\s*:\s*"(https:[^"]+\.mp4[^"]*)"/gi,
        ];
        const found = new Set();
        for (const p of patterns) {
            let m;
            while ((m = p.exec(text)) !== null) {
                try {
                    let url = JSON.parse('"' + m[1] + '"'); // decode unicode escapes
                    if (url.startsWith('https') && (url.includes('.mp4') || url.includes('video'))) found.add(url);
                } catch (e) {
                    if (m[1].startsWith('https')) found.add(m[1]);
                }
            }
        }
        return [...found];
    }

    // ── MATCH CDN URL ↔ srcObject ─────────────────────────────────────────────
    // Logic: khi 2 sự kiện xảy ra trong ~2s, ghép chúng lại.
    // Ưu tiên: nếu đã có video đang phát trong container, gán thẳng không cần queue.

    function onCdnUrlsFound(urls) {
        if (!urls.length) return;
        const now = Date.now();

        for (const url of urls) {
            console.log('%c📹 CDN URL:', 'color:#4CAF50', url.substring(0, 90));

            // Thử match ngay với video đang phát
            const container = getActiveContainer();
            if (container) {
                const playing = getPlayingVideo(container);
                if (playing && !videoToCdnMap.has(playing)) {
                    videoToCdnMap.set(playing, { url, time: now });
                    console.log('%c🎯 Direct bind (CDN→playing video)', 'color:#E91E63');
                    continue;
                }
            }

            // Thử match với pending srcObject gần nhất
            const pending = pendingSrcQueue.filter(e => !e.matched && (now - e.time) < 2000);
            if (pending.length) {
                // Lấy entry gần nhất về mặt thời gian
                pending.sort((a, b) => Math.abs(a.time - now) - Math.abs(b.time - now));
                const best = pending[0];
                best.matched = true;
                videoToCdnMap.set(best.el, { url, time: now });
                console.log('%c🎯 Match (CDN→pending srcObj)', 'color:#E91E63');
                continue;
            }

            // Không có gì match — lưu vào queue để srcObject đến sau match
            pendingCdnQueue.push({ url, time: now, used: false });
            if (pendingCdnQueue.length > 10) pendingCdnQueue.shift();
        }
    }

    function onSrcObjectSet(videoEl) {
        const now = Date.now();
        console.log('%c🎬 srcObject set', 'color:#9C27B0');

        // Thử match với CDN URL đang chờ
        const pending = pendingCdnQueue.filter(e => !e.used && (now - e.time) < 2000);
        if (pending.length) {
            pending.sort((a, b) => Math.abs(a.time - now) - Math.abs(b.time - now));
            const best = pending[0];
            best.used = true;
            videoToCdnMap.set(videoEl, { url: best.url, time: now });
            console.log('%c🎯 Match (srcObj→pending CDN)', 'color:#E91E63', best.url.substring(0, 80));
            return;
        }

        // Không có CDN ngay — thêm vào pending src queue, CDN sẽ đến sau
        const entry = { el: videoEl, time: now, matched: false };
        pendingSrcQueue.push(entry);
        if (pendingSrcQueue.length > 10) pendingSrcQueue.shift();
        console.log('%c⏳ srcObject queued, chờ CDN...', 'color:#FF9800');
    }

    // ── HOOK srcObject ────────────────────────────────────────────────────────
    const srcObjectDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'srcObject');
    if (srcObjectDesc?.set) {
        Object.defineProperty(HTMLMediaElement.prototype, 'srcObject', {
            get: srcObjectDesc.get,
            set: function (val) {
                srcObjectDesc.set.call(this, val);
                if (this instanceof HTMLVideoElement && val != null) {
                    onSrcObjectSet(this);
                }
            },
            configurable: true,
        });
        console.log('%c✅ srcObject hook installed', 'color:#4CAF50');
    }

    // ── OVERRIDE XHR ──────────────────────────────────────────────────────────
    const origOpen = XMLHttpRequest.prototype.open;
    const origSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (method, url) {
        this._fburl = url || '';
        return origOpen.apply(this, arguments);
    };
    // XHR override
    XMLHttpRequest.prototype.send = function (body) {
        const url = this._fburl || '';
        if (url.includes('/api/graphql')) {
            const bodyStr = typeof body === 'string' ? body : '';
            if (bodyStr) {
                const name = getMutationName(bodyStr);
                console.log('%c📡 XHR GraphQL: ' + name, 'color:#888;font-size:11px');
                
                // CHỈ BLOCK KHI STEALTH MODE BẬT
                if (stealthModeEnabled && shouldBlock(bodyStr)) {
                    blockCount++;
                    console.log('%c🔴 CHẶN XHR #' + blockCount, 'color:orange;font-weight:bold');
                    const xhr = this;
                    setTimeout(() => {
                        Object.defineProperty(xhr, 'readyState', { get: () => 4, configurable: true });
                        Object.defineProperty(xhr, 'status', { get: () => 200, configurable: true });
                        Object.defineProperty(xhr, 'responseText', { get: () => JSON.stringify({ data: { success: false, blocked: true } }), configurable: true });
                        xhr.dispatchEvent(new ProgressEvent('load'));
                        xhr.dispatchEvent(new ProgressEvent('loadend'));
                    }, 10);
                    return;
                }
                
                // Nếu stealth mode tắt, vẫn gửi request bình thường
                this.addEventListener('load', function () {
                    try {
                        const urls = extractVideoUrls(this.responseText);
                        if (urls.length) onCdnUrlsFound(urls);
                    } catch (e) {}
                });
            }
        }
        return origSend.apply(this, arguments);
    };

    // ── OVERRIDE FETCH ────────────────────────────────────────────────────────
    const originalFetch = window.fetch;
    // Fetch override
    window.fetch = async function (resource, config) {
        try {
            const url = typeof resource === 'string' ? resource : resource?.url;
            if (url?.includes('/api/graphql')) {
                let bodyStr = '';
                if (typeof config?.body === 'string') bodyStr = config.body;
                else if (resource instanceof Request) { try { bodyStr = await resource.clone().text(); } catch (e) {} }

                if (bodyStr) {
                    const name = getMutationName(bodyStr);
                    console.log('%c📡 Fetch GraphQL: ' + name, 'color:#888;font-size:11px');
                    
                    // CHỈ BLOCK KHI STEALTH MODE BẬT
                    if (stealthModeEnabled && shouldBlock(bodyStr)) {
                        blockCount++;
                        console.log('%c🔴 CHẶN FETCH #' + blockCount, 'color:red;font-weight:bold');
                        return new Response(JSON.stringify({ data: { success: false, blocked: true } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
                    }
                    
                    const response = await originalFetch.apply(this, arguments);
                    response.clone().text().then(text => {
                        const urls = extractVideoUrls(text);
                        if (urls.length) onCdnUrlsFound(urls);
                    }).catch(() => {});
                    return response;
                }
            }
        } catch (e) {}
        return originalFetch.apply(this, arguments);
    };

    // ── CONTEXT HELPERS ───────────────────────────────────────────────────────
    function isReelPage() {
        return location.href.includes('/reel/') || location.href.includes('/reels/');
    }

    function getActiveContainer() {
        // Story: luôn có dialog
        const dialog = document.querySelector('[role="dialog"]');
        if (dialog) return dialog;

        if (isReelPage()) {
            // Reel: Facebook không dùng pagelet cố định.
            // Leo lên từ video đang phát để tìm container đủ lớn.
            const allVideos = [...document.querySelectorAll('video')];
            const playing = allVideos.find(v => !v.paused && v.currentTime > 0.1)
                         || allVideos.find(v => v.readyState >= 3)
                         || allVideos[0];
            if (playing) {
                let el = playing.parentElement;
                for (let i = 0; i < 10 && el && el !== document.body; i++) {
                    const r = el.getBoundingClientRect();
                    if (r.height > 300 && r.width > 200) return el;
                    el = el.parentElement;
                }
            }
            // Reel chiếm full viewport → dùng body làm container
            return document.body;
        }

        return null;
    }

    function getPlayingVideo(container) {
        if (!container) return null;
        // Body container (reel fallback): tìm trong toàn trang
        const videos = [...(container === document.body ? document : container).querySelectorAll('video')];
        // Video đang thực sự phát
        for (const v of videos) {
            if (!v.paused && v.currentTime > 0.1 && v.readyState >= 2) return v;
        }
        // Video đã load xong dù đang pause
        for (const v of videos) {
            if (v.readyState >= 3) return v;
        }
        return videos[0] || null;
    }

    // ── LẤY MEDIA ────────────────────────────────────────────────────────────
    function getVideoUrlFromElement(videoEl) {
        // Kiểm tra các nguồn URL có thể có
        if (videoEl.src) return videoEl.src;
        if (videoEl.currentSrc) return videoEl.currentSrc;
        
        // Kiểm tra source children
        const sources = videoEl.querySelectorAll('source');
        for (const source of sources) {
            if (source.src && source.src.includes('.mp4')) return source.src;
        }
        
        // Kiểm tra data attribute
        if (videoEl.dataset?.videoUrl) return videoEl.dataset.videoUrl;
        if (videoEl.dataset?.src) return videoEl.dataset.src;
        
        return null;
    }
    function observeNewVideos() {
        // Đợi document.body tồn tại
        if (!document.body) {
            console.log('⏳ document.body not ready, waiting...');
            setTimeout(observeNewVideos, 100);
            return;
        }
        
        const observer = new MutationObserver((mutations) => {
            mutations.forEach((mutation) => {
                mutation.addedNodes.forEach((node) => {
                    if (node.nodeName === 'VIDEO') {
                        console.log('%c🎬 New video element detected', 'color:#9C27B0');
                        setTimeout(() => {
                            const url = getVideoUrlFromElement(node);
                            if (url) {
                                console.log('%c📹 Captured video URL:', 'color:#4CAF50', url.substring(0, 80));
                                videoToCdnMap.set(node, { url, time: Date.now() });
                            }
                        }, 500);
                    }
                });
            });
        });
        
        try {
            observer.observe(document.body, { childList: true, subtree: true });
            console.log('%c✅ Video observer started', 'color:#4CAF50');
        } catch (e) {
            console.error('Failed to start observer:', e);
            // Thử lại sau
            setTimeout(observeNewVideos, 500);
        }
    }

    
    function getCurrentMedia() {
        const container = getActiveContainer();
        const isReel = isReelPage();

        console.log('%c🔍 getCurrentMedia — reel:', 'color:#2196F3', isReel, '| container:', !!container);

        if (!container) {
            console.warn('⚠️ Không tìm thấy container');
            return null;
        }

        // ── ẢNH (story only) ──
        if (!isReel) {
            const images = container.querySelectorAll('img');
            let bestImg = null, maxArea = 0;
            for (const img of images) {
                const src = img.src;
                if (!src?.startsWith('http')) continue;
                if (!src.includes('fbcdn.net') && !src.includes('cdninstagram.com')) continue;
                const r = img.getBoundingClientRect();
                const area = r.width * r.height;
                if (area > 20000 && area > maxArea) { maxArea = area; bestImg = img; }
            }
            if (bestImg) {
                console.log('%c✅ Ảnh từ DOM', 'color:#4CAF50');
                return { url: bestImg.src, type: 'image' };
            }
        }

        // ── VIDEO: video đang phát ──
        const playing = getPlayingVideo(container);
        if (playing) {
            
            const directUrl = getVideoUrlFromElement(playing);
            if (directUrl) {
            console.log('%c✅ Video URL from element directly', 'color:#4CAF50', directUrl.substring(0, 80));
            return { url: directUrl, type: 'video' };
        }
        const mapped = videoToCdnMap.get(playing);
            if (mapped?.url) {
                console.log('%c✅ Video (playing, mapped)', 'color:#4CAF50', mapped.url.substring(0, 80));
                return { url: mapped.url, type: 'video' };
            }

            // Playing video chưa được map — thử tất cả CDN queue còn lại chưa dùng
            // Lấy URL gần nhất và gán ngay
            const unusedCdn = pendingCdnQueue.filter(e => !e.used);
            if (unusedCdn.length) {
                unusedCdn.sort((a, b) => b.time - a.time);
                const best = unusedCdn[0];
                best.used = true;
                videoToCdnMap.set(playing, { url: best.url, time: Date.now() });
                console.log('%c✅ Video (fallback from cdn queue)', 'color:#FF9800', best.url.substring(0, 80));
                return { url: best.url, type: 'video' };
            }

            console.warn('⚠️ Playing video chưa có CDN URL');
        }

        // ── VIDEO: tất cả video trong container ──
        for (const v of container.querySelectorAll('video')) {
            const mapped = videoToCdnMap.get(v);
            if (mapped?.url) {
                console.log('%c✅ Video (any mapped video)', 'color:#FF9800');
                return { url: mapped.url, type: 'video' };
            }
        }

        console.log('%c❌ Không tìm thấy media', 'color:red');
        console.log('   pendingCdnQueue:', pendingCdnQueue.length, '| pendingSrcQueue:', pendingSrcQueue.length);
        return null;
    }

    // ── DOWNLOAD ──────────────────────────────────────────────────────────────
    function downloadMedia(media) {
        if (!media?.url) { alert('❌ Không tìm thấy media!\n\nĐợi video bắt đầu phát rồi bấm tải.'); return; }
        const ext = media.type === 'video' ? 'mp4' : 'jpg';
        const prefix = isReelPage() ? 'facebook_reel' : 'facebook_story';
        const filename = `${prefix}_${Date.now()}.${ext}`;
        console.log('%c📤 TẢI:', 'color:#4CAF50;font-weight:bold', media.type, filename);
        window.dispatchEvent(new CustomEvent('__fb_story_download', { detail: { url: media.url, filename, type: media.type } }));
    }

    window.addEventListener('__fb_story_get_media', () => {
        const media = getCurrentMedia();
        window.dispatchEvent(new CustomEvent('__fb_story_media_response', { detail: media || null }));
    });

    // ── UI NÚT TẢI ───────────────────────────────────────────────────────────
    let currentBtn = null, isLoading = false;

    function createDownloadButton(isReel = false) {
        const btn = document.createElement('button');
        btn.id = '__fb_story_dl_btn';
        btn.innerHTML = isReel ? '⬇️ Tải reel' : '⬇️ Tải story';
        btn.style.cssText = [
            'position:fixed!important',
            `bottom:${isReel ? '20px' : '80px'}!important`,
            'right:20px!important',
            `background:linear-gradient(135deg,${isReel ? '#f7971e 0%,#ffd200 100%' : '#667eea 0%,#764ba2 100%'})!important`,
            `color:${isReel ? '#222' : '#fff'}!important`,
            'border:none!important', 'border-radius:50px!important',
            'padding:12px 24px!important', 'font-size:14px!important', 'font-weight:bold!important',
            'font-family:Arial,sans-serif!important', 'cursor:pointer!important',
            'z-index:2147483647!important', 'box-shadow:0 4px 15px rgba(0,0,0,0.3)!important',
            'transition:transform 0.2s ease!important',
        ].join(';');
        btn.onmouseenter = () => { btn.style.transform = 'scale(1.05)'; };
        btn.onmouseleave = () => { btn.style.transform = 'scale(1)'; };

        btn.onclick = async () => {
            if (isLoading) return;
            isLoading = true;
            const orig = btn.innerHTML;
            btn.innerHTML = '⏳ Đang tìm...';
            btn.disabled = true;

            // Thêm delay nhỏ để CDN URL kịp đến nếu vừa chuyển story
            await new Promise(r => setTimeout(r, 400));

            const media = getCurrentMedia();
            if (media?.url) {
                downloadMedia(media);
                btn.innerHTML = '✅ Đã gửi tải!';
                setTimeout(() => { btn.innerHTML = orig; btn.disabled = false; isLoading = false; }, 2000);
            } else {
                btn.innerHTML = '❌ Không tìm thấy';
                setTimeout(() => { btn.innerHTML = orig; btn.disabled = false; isLoading = false; }, 2500);
            }
        };
        return btn;
    }

    function getCurrentContext() {
        if (isReelPage()) return 'reel';
        if (document.querySelector('[role="dialog"]')) return 'story';
        return null;
    }

    function checkAndUpdateButton() {
        if (!document.body) return;
        const ctx = getCurrentContext();

        // Context thay đổi (story → reel, hay đóng story) → reset queue
        if (ctx !== lastContext) {
            console.log(`%c🔄 Context: ${lastContext} → ${ctx}`, 'color:#607D8B');
            // Reset CHỈ queue, không giữ cache cũ (tránh nhầm story trước)
            pendingCdnQueue.length = 0;
            pendingSrcQueue.length = 0;
            lastContext = ctx;
            if (currentBtn) { currentBtn.remove(); currentBtn = null; }
        }

        if (ctx && !currentBtn) {
            currentBtn = createDownloadButton(ctx === 'reel');
            document.body.appendChild(currentBtn);
            console.log(`%c✅ Nút tải (${ctx})`, 'color:#4CAF50');
        } else if (!ctx && currentBtn) {
            currentBtn.remove();
            currentBtn = null;
        }
    }

    setInterval(checkAndUpdateButton, 800);
    console.log('%c✅ Facebook Story/Reel Tool SẴN SÀNG!', 'color:#4CAF50;font-size:16px;font-weight:bold');
})();