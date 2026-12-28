// ================================================
// AI ToolCor - Common Tool Functions
// ================================================

// ===== Sidebar Toggle =====
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (!sidebar || !overlay) return;
    sidebar.classList.toggle('open');
    overlay.classList.toggle('show');
    document.body.style.overflow = sidebar.classList.contains('open') ? 'hidden' : '';
}

function closeSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (!sidebar || !overlay) return;
    sidebar.classList.remove('open');
    overlay.classList.remove('show');
    document.body.style.overflow = '';
}

// ===== Scroll to Top =====
function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===== Float Btn =====
window.addEventListener('scroll', function () {
    const btn = document.querySelector('.float-btn');
    if (btn) btn.classList.toggle('visible', window.scrollY > 400);
}, { passive: true });

// ===== Toast =====
function showToast(msg, duration = 2500) {
    const toast = document.getElementById('toast');
    const messageEl = document.getElementById('toastMessage');
    if (!toast || !messageEl) return;
    
    messageEl.textContent = msg;
    toast.classList.add('show');
    
    setTimeout(() => toast.classList.remove('show'), duration);
}

window.showToast = showToast;

// ===== Copy to Clipboard =====
function copyToClipboard(text, successMsg = 'Copied!') {
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text)
            .then(() => showToast(successMsg))
            .catch(() => showToast('Copy failed'));
    } else {
        // Fallback
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            showToast(successMsg);
        } catch {
            showToast('Copy failed');
        }
        document.body.removeChild(textarea);
    }
}

window.copyToClipboard = copyToClipboard;

// ===== Share =====
function shareContent(title, text, url) {
    if (navigator.share) {
        navigator.share({ title, text, url }).catch(() => {});
    } else {
        copyToClipboard(url, 'Link copied!');
    }
}

window.shareContent = shareContent;

// ===== FAQ Toggle =====
function toggleFaq(btn) {
    const item = btn.closest('.faq-item');
    const isOpen = item.classList.contains('active');
    
    // Close all
    document.querySelectorAll('.faq-item.active').forEach(el => {
        el.classList.remove('active');
        el.querySelector('.faq-question').setAttribute('aria-expanded', 'false');
    });
    
    // Open clicked if was closed
    if (!isOpen) {
        item.classList.add('active');
        btn.setAttribute('aria-expanded', 'true');
    }
}

window.toggleFaq = toggleFaq;

// ===== Render Related Tools =====
function renderRelatedTools(currentSlug, category, count = 6) {
    const grid = document.getElementById('relatedGrid');
    if (!grid || typeof ALL_TOOLS === 'undefined') return;
    
    // Get tools from same category (excluding current)
    let related = ALL_TOOLS
        .filter(t => t.cat === category && t.slug !== currentSlug)
        .slice(0, count);
    
    // If not enough, add popular from other categories
    if (related.length < count) {
        const popular = ALL_TOOLS
            .filter(t => t.popular && t.slug !== currentSlug && !related.includes(t))
            .slice(0, count - related.length);
        related = [...related, ...popular];
    }
    
    grid.innerHTML = related.map(tool => `
        <a href="../${tool.cat}/${tool.slug}.html" class="tool-card">
            <div class="tool-card-icon ${tool.color}">
                <i class="${tool.icon}"></i>
            </div>
            <div class="tool-card-name">${tool.name}</div>
            <div class="tool-card-desc">${tool.desc}</div>
            <div class="tool-card-footer">
                ${tool.popular ? '<span class="tool-badge popular">🔥 Popular</span>' : '<span></span>'}
                <div class="tool-card-arrow">
                    <i class="fa-solid fa-arrow-right"></i>
                </div>
            </div>
        </a>
    `).join('');
}

window.renderRelatedTools = renderRelatedTools;

// ===== Range Slider Live Orange Fill =====
function updateRangeFill(rangeEl) {
    if (!rangeEl) return;
    const min = parseFloat(rangeEl.min) || 0;
    const max = parseFloat(rangeEl.max) || 100;
    const val = parseFloat(rangeEl.value) || 0;
    const pct = max > min ? Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100)) : 0;
    rangeEl.style.setProperty('--range-pct', pct.toFixed(2) + '%');
}

function syncAllRangeFills() {
    document.querySelectorAll('input[type="range"]').forEach(updateRangeFill);
}

function initRangeFills() {
    syncAllRangeFills();
    setTimeout(syncAllRangeFills, 60);
    document.addEventListener('input', (e) => {
        if (e.target && e.target.type === 'range') {
            updateRangeFill(e.target);
        } else {
            syncAllRangeFills();
        }
    });
    document.addEventListener('change', syncAllRangeFills);
    document.addEventListener('click', (e) => {
        if (e.target && e.target.closest('button')) {
            setTimeout(syncAllRangeFills, 10);
        }
    });
}

window.updateRangeFill = updateRangeFill;
window.syncAllRangeFills = syncAllRangeFills;

// ===== Auto-Save & Restore Tool Inputs =====
function getToolSlug() {
    return window.location.pathname.split('/').pop().replace('.html', '') || 'tool';
}

function initAutoSaveInputs() {
    const inputCard = document.querySelector('.tool-card-input');
    if (!inputCard) return;
    const key = 'aitoolcor_inputs_' + getToolSlug();
    const fields = inputCard.querySelectorAll('input[id], select[id], textarea[id]');
    if (!fields.length) return;

    // Restore saved values
    try {
        const saved = JSON.parse(localStorage.getItem(key) || 'null');
        if (saved && typeof saved === 'object') {
            fields.forEach(el => {
                if (Object.prototype.hasOwnProperty.call(saved, el.id)) {
                    if (el.type === 'checkbox' || el.type === 'radio') {
                        el.checked = Boolean(saved[el.id]);
                    } else {
                        el.value = saved[el.id];
                    }
                }
            });
            setTimeout(() => {
                fields[0].dispatchEvent(new Event('input', { bubbles: true }));
                syncAllRangeFills();
            }, 30);
        }
    } catch { /* ignore */ }

    // Save on change/input
    const saveAll = () => {
        const data = {};
        fields.forEach(el => {
            data[el.id] = (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value;
        });
        try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* ignore */ }
    };

    inputCard.addEventListener('input', saveAll);
    inputCard.addEventListener('change', saveAll);

    // Clear saved inputs when Reset button is clicked
    const resetBtn = inputCard.querySelector('.btn-reset');
    if (resetBtn) {
        resetBtn.addEventListener('click', () => {
            localStorage.removeItem(key);
            setTimeout(syncAllRangeFills, 20);
        });
    }
}

// ===== Smart Calculation History =====
function getCalcHistoryKey() {
    return 'aitoolcor_history_' + getToolSlug();
}

function loadCalcHistory() {
    try {
        return JSON.parse(localStorage.getItem(getCalcHistoryKey()) || '[]');
    } catch { return []; }
}

function saveCurrentCalculation() {
    const mainVal = document.querySelector('.result-main-value');
    const mainLabel = document.querySelector('.result-main-label');
    if (!mainVal) return;

    const valueText = mainVal.textContent.trim();
    if (!valueText || valueText === 'Error') return;
    const labelText = mainLabel ? mainLabel.textContent.trim() : 'Result';

    const history = loadCalcHistory();
    const entry = {
        label: labelText,
        value: valueText,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    if (history.length && history[0].value === entry.value && history[0].label === entry.label) {
        showToast('Already saved in history');
        return;
    }

    const updated = [entry, ...history].slice(0, 5);
    try { localStorage.setItem(getCalcHistoryKey(), JSON.stringify(updated)); } catch { /* ignore */ }
    renderCalcHistory();
    showToast('📌 Saved to recent history!');
}

function clearCalcHistory() {
    localStorage.removeItem(getCalcHistoryKey());
    renderCalcHistory();
    showToast('🗑️ History cleared');
}

function renderCalcHistory() {
    const list = document.getElementById('calcHistoryList');
    if (!list) return;
    const history = loadCalcHistory();
    if (!history.length) {
        list.innerHTML = '<p class="calc-history-empty">No saved calculations yet. Click "Save Result" to pin your result.</p>';
        return;
    }
    list.innerHTML = history.map(item => `
        <div class="calc-history-item">
            <div>
                <span class="ch-label">${item.label}</span>
                <strong class="ch-value">${item.value}</strong>
            </div>
            <div class="ch-right">
                <span class="ch-time">${item.time}</span>
                <button type="button" class="ch-copy" onclick="copyToClipboard('${item.value.replace(/'/g, "\\'")}', '✅ Copied!')" title="Copy">
                    <i class="fa-solid fa-copy"></i>
                </button>
            </div>
        </div>
    `).join('');
}

function initCalcHistory() {
    const resultCard = document.querySelector('.tool-card-result');
    if (!resultCard || document.getElementById('calcHistoryBox')) return;

    const box = document.createElement('div');
    box.id = 'calcHistoryBox';
    box.className = 'calc-history-box';
    box.innerHTML = `
        <div class="ch-header">
            <span><i class="fa-solid fa-clock-rotate-left"></i> Recent History</span>
            <div class="ch-actions">
                <button type="button" class="ch-btn save" onclick="saveCurrentCalculation()"><i class="fa-solid fa-bookmark"></i> Save Result</button>
                <button type="button" class="ch-btn" onclick="clearCalcHistory()" title="Clear history"><i class="fa-solid fa-trash"></i></button>
            </div>
        </div>
        <div id="calcHistoryList" class="calc-history-list"></div>
    `;
    resultCard.appendChild(box);
    renderCalcHistory();
}

window.saveCurrentCalculation = saveCurrentCalculation;
window.clearCalcHistory = clearCalcHistory;

document.addEventListener('DOMContentLoaded', function () {
    localStorage.removeItem('aitoolcor_theme');
    document.documentElement.removeAttribute('data-theme');
    initRangeFills();
    initAutoSaveInputs();
    initCalcHistory();
});

// ===== Keyboard =====
document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeSidebar();
});

console.log('✅ Tool common loaded');