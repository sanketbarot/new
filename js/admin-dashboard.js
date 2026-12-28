// ================================================
// AI ToolCor Admin - Smart Command Dashboard JS
// ================================================

'use strict';

let dashboardInitialized = false;
let autoRefreshEnabled = true;
let autoRefreshTimer = null;
let trendDays = 7;

const TRACKER_KEY = 'aitoolcor_analytics';
const TOOLS_STORAGE_KEY = 'aitoolcor_tools_data';
const SETTINGS_KEY = 'aitoolcor_settings';
const THEME_KEY = 'aitoolcor_theme';

// ===== Theme Management (Light Default) =====
function getPreferredTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
}

function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(THEME_KEY, theme);
    const btn = document.getElementById('themeToggle');
    if (btn) {
        btn.innerHTML = theme === 'dark'
            ? '<i class="fa-solid fa-sun"></i><span class="hide-sm">Light</span>'
            : '<i class="fa-solid fa-moon"></i><span class="hide-sm">Dark</span>';
        btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }
}

function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || getPreferredTheme();
    applyTheme(current === 'dark' ? 'light' : 'dark');
}

applyTheme(getPreferredTheme());

// ===== Auth Check =====
function checkDashboardAuth() {
    const isLoggedIn = localStorage.getItem('aitoolcor_admin_auth');
    const loginTime = localStorage.getItem('aitoolcor_admin_login_time');

    if (isLoggedIn !== 'true' || !loginTime) {
        window.location.replace('login.html');
        return false;
    }

    const hoursPassed = (Date.now() - parseInt(loginTime, 10)) / (1000 * 60 * 60);
    if (hoursPassed >= 24) {
        localStorage.removeItem('aitoolcor_admin_auth');
        window.location.replace('login.html');
        return false;
    }
    return true;
}

function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
}

function animateNumber(id, target) {
    const el = document.getElementById(id);
    if (!el) return;
    const end = Number(target) || 0;
    const start = parseInt((el.textContent || '0').replace(/[^0-9]/g, ''), 10) || 0;
    if (start === end) {
        el.textContent = end.toLocaleString('en-IN');
        return;
    }
    const duration = 320;
    const startTime = performance.now();
    function step(now) {
        const progress = Math.min(1, (now - startTime) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        el.textContent = Math.round(start + (end - start) * eased).toLocaleString('en-IN');
        if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}

// ===== Managed Tools =====
function getManagedTools() {
    const defaults = typeof ALL_TOOLS !== 'undefined' ? ALL_TOOLS : [];
    const saved = localStorage.getItem(TOOLS_STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (Array.isArray(parsed) && parsed.length > 0) {
                return parsed.filter(t => t.slug !== 'currency-converter');
            }
        } catch { /* fallback */ }
    }
    return defaults.map(t => ({ ...t }));
}

function saveManagedTools(tools) {
    localStorage.setItem(TOOLS_STORAGE_KEY, JSON.stringify(tools));
}

// ===== Analytics =====
function getAnalytics() {
    try {
        return JSON.parse(localStorage.getItem(TRACKER_KEY)) || {};
    } catch { return {}; }
}

function getToday() {
    return new Date().toISOString().split('T')[0];
}

function getLastNDays(n) {
    const dates = [];
    for (let i = n - 1; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        dates.push(d.toISOString().split('T')[0]);
    }
    return dates;
}

// ===== Render Dashboard =====
function renderDashboard() {
    const tools = getManagedTools();
    if (!tools.length) return;

    const username = localStorage.getItem('aitoolcor_admin_username') || 'admin';
    setText('adminUsername', username);
    setText('welcomeUser', username.charAt(0).toUpperCase() + username.slice(1));

    const activeCount = tools.filter(t => t.active !== false).length;
    const popularCount = tools.filter(t => t.popular).length;
    const categories = [...new Set(tools.map(t => t.cat))];

    setText('totalToolsHero', activeCount);
    setText('navToolsCount', tools.length);
    setText('navCatsCount', categories.length);
    setText('statToolsOf', `Of ${tools.length}`);
    setText('popularCountHero', popularCount);

    updateSessionBadge();
    renderAnalyticsStats(tools);
    renderQuickToolManager(tools);
    renderWeeklyTrend();
    renderCategoryUsage(tools);
    renderTopTools(tools);
    renderRecentActivity(tools);
    renderSiteHealth(tools);
    renderBackupMeta(tools);
}

function updateSessionBadge() {
    const loginTime = parseInt(localStorage.getItem('aitoolcor_admin_login_time'), 10);
    if (!loginTime) return;
    const hoursPassed = Math.floor((Date.now() - loginTime) / 3600000);
    const expiresIn = Math.max(0, 24 - hoursPassed);
    setText('sessionStatus', `Expires in ${expiresIn}h`);
}

// ===== Smart KPI Cards =====
function renderAnalyticsStats(tools) {
    const analytics = getAnalytics();
    const today = getToday();
    const periodDays = getLastNDays(trendDays);

    let totalViews = 0;
    let todayViews = 0;
    let periodViews = 0;
    let toolsUsed = 0;
    const catViews = {};

    Object.keys(analytics).forEach(key => {
        if (key === '_global') return;
        const tool = analytics[key];
        if ((tool.totalViews || 0) > 0) toolsUsed++;
        totalViews += tool.totalViews || 0;
        todayViews += (tool.dailyViews && tool.dailyViews[today]) || 0;

        periodDays.forEach(date => {
            periodViews += (tool.dailyViews && tool.dailyViews[date]) || 0;
        });

        const info = tools.find(t => t.slug === key);
        if (info) {
            catViews[info.cat] = (catViews[info.cat] || 0) + (tool.totalViews || 0);
        }
    });

    const topCatEntry = Object.entries(catViews).sort((a, b) => b[1] - a[1])[0];
    setText('topCatHero', topCatEntry ? topCatEntry[0].replace('-', ' ').toUpperCase() : 'FINANCE');

    animateNumber('statTotalViews', totalViews);
    animateNumber('statTodayViews', todayViews);
    animateNumber('statWeekViews', periodViews);
    animateNumber('statToolsUsed', toolsUsed);
    setText('statPeriodLabel', `Last ${trendDays} Days`);
}

// ===== Live Quick Tool Manager =====
function renderQuickToolManager(toolsArg) {
    const tbody = document.getElementById('qmTableBody');
    if (!tbody) return;

    const tools = toolsArg || getManagedTools();
    const analytics = getAnalytics();
    const q = (document.getElementById('qmSearchInput')?.value || '').trim().toLowerCase();
    const cat = document.getElementById('qmCategoryFilter')?.value || 'all';
    const status = document.getElementById('qmStatusFilter')?.value || 'all';

    const filtered = tools.filter(t => {
        const matchCat = cat === 'all' || t.cat === cat;
        const matchQuery = !q || t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q) || t.cat.toLowerCase().includes(q);
        const isActive = t.active !== false;
        const matchStatus =
            status === 'all' ||
            (status === 'active' && isActive) ||
            (status === 'hidden' && !isActive) ||
            (status === 'popular' && Boolean(t.popular)) ||
            (status === 'new' && Boolean(t.isNew));
        return matchCat && matchQuery && matchStatus;
    });

    const visible = filtered.slice(0, 12);
    if (visible.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--gray-500);">No matching tools found</td></tr>';
        return;
    }

    tbody.innerHTML = visible.map(tool => {
        const views = (analytics[tool.slug] && analytics[tool.slug].totalViews) || 0;
        const isActive = tool.active !== false;
        const isPopular = Boolean(tool.popular);
        const isNew = Boolean(tool.isNew);
        return `
            <tr>
                <td>
                    <div class="qm-tool-cell">
                        <div class="tool-list-icon ${tool.color}" style="width:30px;height:30px;border-radius:8px;font-size:12px;">
                            <i class="${tool.icon}"></i>
                        </div>
                        <div>
                            <div style="font-weight:700;color:var(--ink);">${tool.name}</div>
                            <div style="font-size:11px;color:var(--gray-500);">${tool.slug}</div>
                        </div>
                    </div>
                </td>
                <td style="text-transform:capitalize;color:var(--gray-700);font-weight:600;">${tool.cat.replace('-', ' ')}</td>
                <td style="font-weight:700;color:var(--ink);">${views.toLocaleString('en-IN')}</td>
                <td>
                    <button type="button" class="qm-toggle-btn ${isActive ? 'on-active' : ''}" onclick="toggleToolField('${tool.slug}', 'active')">
                        ${isActive ? 'Active' : 'Hidden'}
                    </button>
                </td>
                <td>
                    <button type="button" class="qm-toggle-btn ${isPopular ? 'on-popular' : ''}" onclick="toggleToolField('${tool.slug}', 'popular')">
                        ${isPopular ? '🔥 Popular' : 'Standard'}
                    </button>
                </td>
                <td>
                    <button type="button" class="qm-toggle-btn ${isNew ? 'on-new' : ''}" onclick="toggleToolField('${tool.slug}', 'isNew')">
                        ${isNew ? '✨ New' : 'Normal'}
                    </button>
                </td>
                <td>
                    <a href="../pages/${tool.cat}/${tool.slug}.html" target="_blank" class="chip-sm" style="display:inline-flex;">
                        <i class="fa-solid fa-arrow-up-right-from-square"></i>
                    </a>
                </td>
            </tr>
        `;
    }).join('');
}

function toggleToolField(slug, field) {
    const tools = getManagedTools();
    const idx = tools.findIndex(t => t.slug === slug);
    if (idx === -1) return;
    if (field === 'active') {
        tools[idx].active = tools[idx].active === false;
    } else {
        tools[idx][field] = !tools[idx][field];
    }
    saveManagedTools(tools);
    renderDashboard();
    showToast(`Updated ${tools[idx].name}`);
}

function bulkActivateAll() {
    const tools = getManagedTools().map(t => ({ ...t, active: true }));
    saveManagedTools(tools);
    renderDashboard();
    showToast('✅ All tools activated!');
}

function resetToolsToDefault() {
    if (!confirm('Reset all tool toggles to default?')) return;
    localStorage.removeItem(TOOLS_STORAGE_KEY);
    renderDashboard();
    showToast('🔄 Restored default tools!');
}

// ===== Timeframe & Traffic Trend =====
function setTrendRange(days) {
    trendDays = days;
    document.querySelectorAll('.tf-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.days, 10) === days);
    });
    renderDashboard();
}

function renderWeeklyTrend() {
    const container = document.getElementById('weeklyTrendChart');
    if (!container) return;

    const analytics = getAnalytics();
    const dates = getLastNDays(trendDays);
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    const dailyTotals = dates.map(date => {
        let total = 0;
        Object.keys(analytics).forEach(key => {
            if (key === '_global') return;
            const tool = analytics[key];
            total += (tool.dailyViews && tool.dailyViews[date]) || 0;
        });
        const dt = new Date(date + 'T00:00:00');
        return { date, total, label: trendDays <= 7 ? dayNames[dt.getDay()] : `${dt.getDate()}/${dt.getMonth() + 1}` };
    });

    const maxTotal = Math.max(...dailyTotals.map(d => d.total), 1);

    container.innerHTML = `<div style="display:flex;align-items:flex-end;justify-content:space-around;height:190px;gap:6px;padding:12px 0;">${dailyTotals.map(d => {
        const barHeight = Math.max(8, (d.total / maxTotal) * 140);
        const isToday = d.date === getToday();
        const color = isToday
            ? 'linear-gradient(180deg, #FFA94D, #FB923C)'
            : 'linear-gradient(180deg, #FED7AA, #FDBA74)';
        return `
            <div class="trend-col" title="${d.date}: ${d.total} views">
                <span style="font-size:11px;font-weight:700;color:${isToday ? 'var(--accent-deep)' : 'var(--ink)'};">${d.total}</span>
                <div class="trend-bar" style="height:${barHeight}px;background:${color};"></div>
                <span style="font-size:10px;font-weight:${isToday ? '700' : '500'};color:${isToday ? 'var(--accent-deep)' : 'var(--gray-500)'};">${d.label}</span>
            </div>
        `;
    }).join('')}</div>`;
}

// ===== Category Usage =====
function renderCategoryUsage(toolsArg) {
    const container = document.getElementById('categoryUsageChart');
    if (!container) return;

    const tools = toolsArg || getManagedTools();
    const analytics = getAnalytics();
    const catViews = {};
    let totalViews = 0;

    Object.keys(analytics).forEach(key => {
        if (key === '_global') return;
        const tool = analytics[key];
        const info = tools.find(t => t.slug === key);
        if (info) {
            catViews[info.cat] = (catViews[info.cat] || 0) + (tool.totalViews || 0);
            totalViews += tool.totalViews || 0;
        }
    });

    const catData = {
        'finance':   { emoji: '💰', color: '#10B981' },
        'health':    { emoji: '❤️', color: '#EC4899' },
        'business':  { emoji: '💼', color: '#3B82F6' },
        'daily-use': { emoji: '🪄', color: '#FB923C' },
        'education': { emoji: '🎓', color: '#8B5CF6' },
        'math':      { emoji: '🔢', color: '#F59E0B' },
        'utility':   { emoji: '🛠️', color: '#06B6D4' }
    };

    if (totalViews === 0) {
        container.innerHTML = '<p class="muted" style="text-align:center;padding:30px;">No usage data yet — click "Demo Data" to preview</p>';
        return;
    }

    container.innerHTML = Object.keys(catData).map(cat => {
        const views = catViews[cat] || 0;
        const pct = totalViews > 0 ? ((views / totalViews) * 100).toFixed(1) : '0.0';
        const barWidth = totalViews > 0 ? (views / totalViews) * 100 : 0;
        return `
            <div style="display:flex;align-items:center;gap:10px;padding:7px 0;">
                <span style="font-size:18px;width:28px;">${catData[cat].emoji}</span>
                <div style="flex:1;">
                    <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
                        <span style="font-size:12px;font-weight:600;color:var(--ink);text-transform:capitalize;">${cat.replace('-', ' ')}</span>
                        <span style="font-size:12px;font-weight:700;color:var(--gray-700);">${views.toLocaleString('en-IN')} (${pct}%)</span>
                    </div>
                    <div style="height:8px;background:var(--border-line);border-radius:999px;overflow:hidden;">
                        <div style="height:100%;width:${barWidth}%;background:${catData[cat].color};border-radius:999px;transition:width 0.5s;"></div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ===== Top 10 Tools =====
function renderTopTools(toolsArg) {
    const container = document.getElementById('topToolsChart');
    if (!container) return;

    const tools = toolsArg || getManagedTools();
    const analytics = getAnalytics();
    const toolStats = [];

    Object.keys(analytics).forEach(key => {
        if (key === '_global') return;
        const tool = analytics[key];
        const info = tools.find(t => t.slug === key);
        toolStats.push({
            slug: key,
            name: info ? info.name : key,
            icon: info ? info.icon : 'fa-solid fa-calculator',
            color: info ? info.color : 'peach',
            views: tool.totalViews || 0
        });
    });

    toolStats.sort((a, b) => b.views - a.views);
    const top10 = toolStats.slice(0, 10);
    const maxViews = top10.length > 0 ? Math.max(1, top10[0].views) : 1;

    if (top10.length === 0) {
        container.innerHTML = `
            <div style="text-align:center;padding:34px 20px;">
                <i class="fa-solid fa-chart-bar" style="font-size:40px;color:var(--gray-400);margin-bottom:10px;display:block;"></i>
                <p style="font-size:14px;font-weight:700;color:var(--ink);">No Analytics Data Yet</p>
                <p class="muted" style="margin-bottom:12px;">Visit calculators or generate demo data to preview rankings.</p>
                <button type="button" class="chip-sm" style="margin:0 auto;" onclick="generateDemoAnalytics()">
                    <i class="fa-solid fa-wand-magic-sparkles"></i> Generate Demo Data
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = top10.map((tool, i) => {
        const barWidth = Math.max(6, (tool.views / maxViews) * 100);
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`;
        const barBg = i < 3 ? 'linear-gradient(90deg, #FFA94D, #FB923C)' : 'linear-gradient(90deg, #60A5FA, #3B82F6)';
        return `
            <div style="display:flex;align-items:center;gap:12px;padding:9px;background:${i < 3 ? 'var(--bg-soft)' : 'transparent'};border-radius:var(--r-sm);margin-bottom:6px;">
                <span style="font-size:15px;width:28px;text-align:center;font-weight:700;">${medal}</span>
                <div class="tool-list-icon ${tool.color}" style="width:30px;height:30px;border-radius:8px;font-size:12px;">
                    <i class="${tool.icon}"></i>
                </div>
                <div style="flex:1;min-width:0;">
                    <div style="font-size:13px;font-weight:700;color:var(--ink);margin-bottom:4px;">${tool.name}</div>
                    <div style="height:7px;background:var(--border-line);border-radius:999px;overflow:hidden;">
                        <div style="height:100%;width:${barWidth}%;background:${barBg};border-radius:999px;transition:width 0.5s;"></div>
                    </div>
                </div>
                <div style="text-align:right;flex-shrink:0;">
                    <div style="font-size:15px;font-weight:800;color:var(--ink);">${tool.views.toLocaleString('en-IN')}</div>
                    <div style="font-size:10px;color:var(--gray-500);">views</div>
                </div>
            </div>
        `;
    }).join('');
}

// ===== Live Activity Feed =====
function renderRecentActivity(toolsArg) {
    const container = document.getElementById('recentActivityList');
    if (!container) return;

    const tools = toolsArg || getManagedTools();
    const analytics = getAnalytics();
    const allSessions = [];

    Object.keys(analytics).forEach(key => {
        if (key === '_global') return;
        const tool = analytics[key];
        if (Array.isArray(tool.sessions)) {
            tool.sessions.forEach(s => {
                const info = tools.find(t => t.slug === key);
                allSessions.push({
                    slug: key,
                    name: info ? info.name : key,
                    icon: info ? info.icon : 'fa-solid fa-calculator',
                    color: info ? info.color : 'peach',
                    cat: info ? info.cat : 'finance',
                    timestamp: s.timestamp
                });
            });
        }
    });

    allSessions.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    const recent = allSessions.slice(0, 10);

    if (recent.length === 0) {
        container.innerHTML = '<p class="muted" style="text-align:center;padding:30px;">No recent activity</p>';
        return;
    }

    container.innerHTML = recent.map(item => {
        const time = new Date(item.timestamp);
        const diffMin = Math.floor((Date.now() - time.getTime()) / 60000);
        let timeAgo = 'Just now';
        if (diffMin >= 1 && diffMin < 60) timeAgo = `${diffMin}m ago`;
        else if (diffMin >= 60 && diffMin < 1440) timeAgo = `${Math.floor(diffMin / 60)}h ago`;
        else if (diffMin >= 1440) timeAgo = `${Math.floor(diffMin / 1440)}d ago`;

        return `
            <a href="../pages/${item.cat}/${item.slug}.html" target="_blank" class="tool-list-item">
                <div class="tool-list-icon ${item.color}"><i class="${item.icon}"></i></div>
                <div class="tool-list-info">
                    <span class="tool-list-name">${item.name}</span>
                    <span class="tool-list-cat">${timeAgo}</span>
                </div>
                <span style="font-size:11px;color:var(--gray-500);">${time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
            </a>
        `;
    }).join('');
}

// ===== Site Health & Daily Auto-SEO =====
let cachedSeoReport = null;

function loadSeoReport() {
    if (location.protocol === 'file:') return;
    fetch('../data/seo-report.json?t=' + Date.now())
        .then(r => (r.ok ? r.json() : null))
        .then(data => {
            if (data) {
                cachedSeoReport = data;
                renderSiteHealth(getManagedTools());
            }
        })
        .catch(() => {});
}

function renderSiteHealth(tools) {
    const container = document.getElementById('siteHealthList');
    if (!container) return;

    const activeCount = tools.filter(t => t.active !== false).length;
    const hiddenCount = tools.length - activeCount;
    const analyticsCount = Object.keys(getAnalytics()).filter(k => k !== '_global').length;
    const seoDate = cachedSeoReport ? cachedSeoReport.date : getToday();
    const seoScore = cachedSeoReport ? `${cachedSeoReport.score}/100` : '100/100';

    const checks = [
        { label: 'Active Calculators', val: `${activeCount} / ${tools.length} live`, ok: activeCount > 0 },
        { label: 'Hidden Calculators', val: `${hiddenCount} hidden`, ok: hiddenCount === 0 },
        { label: 'Daily Auto-SEO Sync', val: `${seoDate} (${seoScore})`, ok: true },
        { label: 'Indexed Sitemap URLs', val: `${activeCount + 1} URLs ready`, ok: true },
        { label: 'Analytics Tracking', val: `${analyticsCount} tools tracked`, ok: analyticsCount > 0 }
    ];

    const score = Math.round((checks.filter(c => c.ok).length / checks.length) * 100);
    setText('healthScoreBadge', `${score}% Ready`);

    container.innerHTML = checks.map(c => `
        <div class="health-row">
            <span class="health-row-left">
                <i class="fa-solid ${c.ok ? 'fa-circle-check' : 'fa-triangle-exclamation warn'}"></i>
                ${c.label}
            </span>
            <span style="font-weight:700;color:var(--gray-700);">${c.val}</span>
        </div>
    `).join('');
}

function downloadGeneratedSitemap() {
    const tools = getManagedTools().filter(t => t.active !== false);
    const today = getToday();
    const base = 'https://calculator.aitoolcor.com';
    const urls = [
        `    <url><loc>${base}/</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
        ...tools.map(t => `    <url><loc>${base}/pages/${t.cat}/${t.slug}.html</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>${t.popular ? '0.9' : '0.8'}</priority></url>`)
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
    downloadBlob(xml, 'sitemap.xml', 'application/xml');
    showToast(`🗺️ Generated sitemap.xml (${tools.length + 1} URLs)!`);
}

// ===== Backup & Restore Hub =====
function renderBackupMeta(tools) {
    const el = document.getElementById('backupMeta');
    if (!el) return;
    const totalBytes =
        (localStorage.getItem(TOOLS_STORAGE_KEY) || '').length +
        (localStorage.getItem(TRACKER_KEY) || '').length +
        (localStorage.getItem(SETTINGS_KEY) || '').length;
    const kb = (totalBytes / 1024).toFixed(1);
    el.innerHTML = `
        <span><strong>${tools.length}</strong> tools configured</span>
        <span>Storage used: <strong>${kb} KB</strong></span>
        <span>Format: <strong>JSON Snapshot</strong></span>
    `;
}

function exportFullBackup() {
    const payload = {
        version: '3.0',
        exportedAt: new Date().toISOString(),
        tools: getManagedTools(),
        analytics: getAnalytics(),
        settings: (() => {
            try { return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}; } catch { return {}; }
        })()
    };
    downloadBlob(JSON.stringify(payload, null, 2), `aitoolcor-full-backup-${getToday()}.json`, 'application/json');
    showToast('💾 Full backup downloaded!');
}

function importFullBackup(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const parsed = JSON.parse(e.target.result);
            if (Array.isArray(parsed.tools)) localStorage.setItem(TOOLS_STORAGE_KEY, JSON.stringify(parsed.tools));
            if (parsed.analytics && typeof parsed.analytics === 'object') localStorage.setItem(TRACKER_KEY, JSON.stringify(parsed.analytics));
            if (parsed.settings && typeof parsed.settings === 'object') localStorage.setItem(SETTINGS_KEY, JSON.stringify(parsed.settings));
            renderDashboard();
            showToast('✅ Backup restored successfully!');
        } catch {
            showToast('❌ Invalid backup JSON file', 'error');
        }
        input.value = '';
    };
    reader.readAsText(file);
}

// ===== Demo Analytics Generator =====
function generateDemoAnalytics() {
    const tools = getManagedTools();
    const sampleSlugs = ['emi-calculator', 'sip-calculator', 'bmi-calculator', 'gst-calculator', 'profit-margin-calculator', 'age-calculator', 'percentage-calculator', 'gpa-calculator', 'scientific-calculator', 'qr-code-generator'];
    const dates = getLastNDays(14);
    const data = getAnalytics();

    sampleSlugs.forEach((slug, idx) => {
        if (!tools.some(t => t.slug === slug)) return;
        const dailyViews = {};
        let total = 0;
        dates.forEach((date, dIdx) => {
            const v = Math.max(4, Math.round((12 - idx) * (dIdx + 2) * 1.1));
            dailyViews[date] = v;
            total += v;
        });
        data[slug] = {
            totalViews: total,
            dailyViews,
            lastVisit: new Date().toISOString(),
            sessions: [{ timestamp: new Date(Date.now() - idx * 360000).toISOString(), date: getToday() }]
        };
    });

    localStorage.setItem(TRACKER_KEY, JSON.stringify(data));
    renderDashboard();
    showToast('✨ 14-day demo analytics generated!');
}

// ===== Export Analytics (JSON & CSV) =====
function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function exportAnalytics() {
    downloadBlob(JSON.stringify(getAnalytics(), null, 2), `aitoolcor-analytics-${Date.now()}.json`, 'application/json');
    showToast('📥 JSON exported!');
}

function exportAnalyticsCSV() {
    const analytics = getAnalytics();
    const tools = getManagedTools();
    const today = getToday();
    const rows = [['Slug', 'Name', 'Category', 'Total Views', 'Today Views', 'Last Visit']];

    Object.keys(analytics).forEach(key => {
        if (key === '_global') return;
        const item = analytics[key];
        const info = tools.find(t => t.slug === key);
        rows.push([
            key,
            `"${(info ? info.name : key).replace(/"/g, '""')}"`,
            info ? info.cat : 'unknown',
            item.totalViews || 0,
            (item.dailyViews && item.dailyViews[today]) || 0,
            item.lastVisit || ''
        ]);
    });

    downloadBlob(rows.map(r => r.join(',')).join('\n'), `aitoolcor-analytics-${Date.now()}.csv`, 'text/csv;charset=utf-8;');
    showToast('📥 CSV exported!');
}

function clearAnalytics() {
    if (!confirm('Clear all analytics data? This cannot be undone.')) return;
    localStorage.removeItem(TRACKER_KEY);
    renderDashboard();
    showToast('🗑️ Analytics cleared!');
}

// ===== Auto-Refresh & Manual Refresh =====
function startAutoRefresh() {
    if (autoRefreshTimer) clearInterval(autoRefreshTimer);
    autoRefreshTimer = setInterval(() => {
        if (autoRefreshEnabled) renderDashboard();
    }, 15000);
}

function toggleAutoRefresh() {
    autoRefreshEnabled = !autoRefreshEnabled;
    const btn = document.getElementById('autoRefreshBtn');
    if (btn) {
        btn.classList.toggle('paused', !autoRefreshEnabled);
        btn.innerHTML = `<span class="live-dot"></span><span class="hide-sm">${autoRefreshEnabled ? 'Live' : 'Paused'}</span>`;
    }
    showToast(autoRefreshEnabled ? '🟢 Live auto-refresh enabled' : '⏸️ Auto-refresh paused');
}

function refreshDashboard() {
    renderDashboard();
    showToast('🔄 Dashboard refreshed!');
}

// ===== Sidebar =====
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

// ===== Logout =====
function confirmLogout() {
    document.getElementById('logoutModal').classList.add('show');
}

function closeLogoutModal(event) {
    if (event && event.target !== event.currentTarget) return;
    document.getElementById('logoutModal').classList.remove('show');
}

function performLogout() {
    localStorage.removeItem('aitoolcor_admin_auth');
    localStorage.removeItem('aitoolcor_admin_login_time');
    localStorage.removeItem('aitoolcor_admin_username');
    sessionStorage.setItem('justLoggedOut', 'true');
    showToast('👋 Logging out...');
    setTimeout(() => window.location.replace('login.html'), 800);
}

// ===== Toast =====
function showToast(message, type = 'success', duration = 2500) {
    const toast = document.getElementById('toast');
    const messageEl = document.getElementById('toastMessage');
    if (!toast || !messageEl) return;
    messageEl.textContent = message;
    toast.className = 'toast ' + type + ' show';
    setTimeout(() => toast.classList.remove('show'), duration);
}

// ===== Keyboard & Cross-Tab Sync =====
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { closeLogoutModal(); closeSidebar(); }
    if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        const search = document.getElementById('qmSearchInput');
        if (search) { e.preventDefault(); search.focus(); }
    }
});

window.addEventListener('storage', (e) => {
    if (e.key === TRACKER_KEY || e.key === TOOLS_STORAGE_KEY || e.key === SETTINGS_KEY) {
        renderDashboard();
    }
});

// ===== Initialize =====
function initDashboard() {
    if (dashboardInitialized) return;
    dashboardInitialized = true;
    if (!checkDashboardAuth()) return;
    applyTheme(getPreferredTheme());
    renderDashboard();
    loadSeoReport();
    startAutoRefresh();
    console.log('🎯 Smart Command Dashboard v3.0 Loaded');
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDashboard);
} else {
    initDashboard();
}
