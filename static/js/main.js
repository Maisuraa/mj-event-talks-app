// State Management
let allReleaseItems = [];
let selectedItems = new Set();
let activeCategoryFilter = 'all';
let searchQuery = '';

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const refreshText = document.getElementById('refresh-text');
const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear-btn');
const categoryFilters = document.getElementById('category-filters');
const timeline = document.getElementById('timeline');
const skeletonLoader = document.getElementById('skeleton-loader');
const emptyState = document.getElementById('empty-state');
const resetFiltersBtn = document.getElementById('reset-filters-btn');
const syncTimeSpan = document.getElementById('sync-time');
const cacheWarningP = document.getElementById('cache-warning');
const selectionBanner = document.getElementById('selection-banner');
const selectedCountSpan = document.getElementById('selected-count');
const tweetSelectedBtn = document.getElementById('tweet-selected-btn');
const clearSelectedBtn = document.getElementById('clear-selected-btn');
const toastContainer = document.getElementById('toast-container');

// Theme Toggle Elements
const themeToggleBtn = document.getElementById('theme-toggle-btn');
const themeSunIcon = document.getElementById('theme-sun-icon');
const themeMoonIcon = document.getElementById('theme-moon-icon');

// Tweet Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCountSpan = document.getElementById('char-count');
const closeModalBtn = document.getElementById('close-modal');
const cancelTweetBtn = document.getElementById('cancel-tweet');
const publishTweetBtn = document.getElementById('publish-tweet-btn');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initializeTheme();
    fetchReleaseNotes();
    setupEventListeners();
});

// Event Listeners Setup
function setupEventListeners() {
    // Refresh Button
    refreshBtn.addEventListener('click', () => {
        fetchReleaseNotes(true);
    });

    // Search Input
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        searchClearBtn.style.display = searchQuery ? 'block' : 'none';
        renderTimeline();
    });

    // Search Clear
    searchClearBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        searchClearBtn.style.display = 'none';
        searchInput.focus();
        renderTimeline();
    });

    // Category Filters
    categoryFilters.addEventListener('click', (e) => {
        const button = e.target.closest('.filter-btn');
        if (!button) return;

        // Update active class
        document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
        button.classList.add('active');

        activeCategoryFilter = button.dataset.category;
        renderTimeline();
    });

    // Reset Filters button (Empty State)
    resetFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        searchClearBtn.style.display = 'none';
        
        document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
        document.getElementById('filter-all').classList.add('active');
        activeCategoryFilter = 'all';

        renderTimeline();
    });

    // Clear Selected Banner Button
    clearSelectedBtn.addEventListener('click', clearSelection);

    // Tweet Selected Button
    tweetSelectedBtn.addEventListener('click', () => {
        const itemsToTweet = allReleaseItems.filter(item => selectedItems.has(item.id));
        openTweetComposer(itemsToTweet);
    });

    // Modal Close Events
    closeModalBtn.addEventListener('click', closeTweetModal);
    cancelTweetBtn.addEventListener('click', closeTweetModal);
    
    // Close modal on outside click
    window.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });

    // Character Counter for Textarea
    tweetTextarea.addEventListener('input', updateCharCounter);

    // Theme Toggle Button click
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', toggleTheme);
    }
}

// Initialize theme from localStorage
function initializeTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    if (savedTheme === 'light') {
        document.body.classList.add('light-theme');
        if (themeSunIcon) themeSunIcon.style.display = 'block';
        if (themeMoonIcon) themeMoonIcon.style.display = 'none';
    } else {
        document.body.classList.remove('light-theme');
        if (themeSunIcon) themeSunIcon.style.display = 'none';
        if (themeMoonIcon) themeMoonIcon.style.display = 'block';
    }
}

// Toggle light/dark theme
function toggleTheme() {
    const isLight = document.body.classList.toggle('light-theme');
    if (isLight) {
        localStorage.setItem('theme', 'light');
        if (themeSunIcon) themeSunIcon.style.display = 'block';
        if (themeMoonIcon) themeMoonIcon.style.display = 'none';
        showToast('Light theme enabled', 'success');
    } else {
        localStorage.setItem('theme', 'dark');
        if (themeSunIcon) themeSunIcon.style.display = 'none';
        if (themeMoonIcon) themeMoonIcon.style.display = 'block';
        showToast('Dark theme enabled', 'success');
    }
}

// Fetch Release Notes from API
async function fetchReleaseNotes(forceRefresh = false) {
    showLoading(true);
    clearSelection();

    try {
        const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || 'Failed to fetch release notes.');
        }

        const resData = await response.json();
        const feedData = resData.data;
        
        // Show warning if backend sent one (e.g. network failure fallback to cache)
        if (resData.warning) {
            showToast(resData.warning, 'warning', 8000);
            cacheWarningP.textContent = resData.warning;
            cacheWarningP.style.display = 'block';
        } else {
            cacheWarningP.style.display = 'none';
        }

        // Process notes
        processRawFeedData(feedData);
        
        // Update Sync UI
        const syncDate = new Date(feedData.fetched_at);
        syncTimeSpan.textContent = syncDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

        showToast(forceRefresh ? 'Release notes updated successfully!' : 'Release notes loaded.', 'success');
        
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showToast(error.message || 'An error occurred while loading release notes.', 'error', 6000);
        
        if (allReleaseItems.length === 0) {
            // If we have nothing, show empty state with error message
            emptyState.querySelector('h2').textContent = 'Error Loading Feed';
            emptyState.querySelector('p').textContent = error.message || 'Please check your connection and try again.';
            emptyState.style.display = 'flex';
            timeline.style.display = 'none';
        }
    } finally {
        showLoading(false);
    }
}

// Parse Raw HTML in Atom feed entries into categorized elements
function processRawFeedData(feedData) {
    allReleaseItems = [];
    
    feedData.entries.forEach(entry => {
        const parsedItems = parseEntryContent(entry);
        allReleaseItems.push(...parsedItems);
    });

    // Populate Sidebar Stats and Render
    updateSidebarStats();
    renderTimeline();
}

// Custom HTML parser for GCP release feed formatting
function parseEntryContent(entry) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(entry.content, 'text/html');
    const items = [];
    
    let currentCategory = 'change'; // Default fallback
    let currentHtmlParts = [];
    let itemIndex = 0;
    
    const children = Array.from(doc.body.children);
    
    if (children.length === 0) {
        // Fallback for non-HTML elements
        items.push({
            id: `${entry.id}-${itemIndex}`,
            date: entry.title,
            updated: entry.updated,
            link: entry.link,
            category: 'change',
            htmlContent: entry.content
        });
        return items;
    }
    
    children.forEach(child => {
        if (child.tagName === 'H3') {
            // Save current buffer if exists
            if (currentHtmlParts.length > 0) {
                items.push({
                    id: `${entry.id}-${itemIndex++}`,
                    date: entry.title,
                    updated: entry.updated,
                    link: entry.link,
                    category: currentCategory,
                    htmlContent: currentHtmlParts.join('')
                });
                currentHtmlParts = [];
            }
            
            // Determine category from H3 header
            const headerText = child.textContent.trim().toLowerCase();
            if (headerText.includes('feature')) {
                currentCategory = 'feature';
            } else if (headerText.includes('issue') || headerText.includes('fix') || headerText.includes('bug')) {
                currentCategory = 'issue';
            } else if (headerText.includes('deprecation')) {
                currentCategory = 'deprecation';
            } else {
                currentCategory = 'change'; // Change / Notice
            }
        } else {
            currentHtmlParts.push(child.outerHTML);
        }
    });
    
    // Flush final item
    if (currentHtmlParts.length > 0) {
        items.push({
            id: `${entry.id}-${itemIndex++}`,
            date: entry.title,
            updated: entry.updated,
            link: entry.link,
            category: currentCategory,
            htmlContent: currentHtmlParts.join('')
        });
    }
    
    return items;
}

// Sidebar Counts & Stats
function updateSidebarStats() {
    const stats = {
        total: allReleaseItems.length,
        feature: 0,
        change: 0,
        issue: 0,
        deprecation: 0
    };

    allReleaseItems.forEach(item => {
        if (stats[item.category] !== undefined) {
            stats[item.category]++;
        }
    });

    // Write counts to UI
    document.querySelector('#stat-total .stat-value').textContent = stats.total;
    document.querySelector('#stat-features .stat-value').textContent = stats.feature;
    document.querySelector('#stat-changes .stat-value').textContent = stats.change;
    document.querySelector('#stat-issues .stat-value').textContent = stats.issue;

    document.getElementById('count-all').textContent = stats.total;
    document.getElementById('count-feature').textContent = stats.feature;
    document.getElementById('count-change').textContent = stats.change;
    document.getElementById('count-issue').textContent = stats.issue;
    document.getElementById('count-deprecation').textContent = stats.deprecation;
}

// Render Timeline list
function renderTimeline() {
    // 1. Filter items
    const filteredItems = allReleaseItems.filter(item => {
        // Category Filter
        const matchesCategory = activeCategoryFilter === 'all' || item.category === activeCategoryFilter;
        
        // Search Filter
        const plainText = stripHtml(item.htmlContent).toLowerCase();
        const matchesSearch = !searchQuery || 
                             item.date.toLowerCase().includes(searchQuery) || 
                             plainText.includes(searchQuery) ||
                             item.category.includes(searchQuery);
                             
        return matchesCategory && matchesSearch;
    });

    // 2. Handle Empty State
    if (filteredItems.length === 0) {
        timeline.style.display = 'none';
        emptyState.style.display = 'flex';
        // Reset custom texts in case it was an error
        emptyState.querySelector('h2').textContent = 'No updates match your search';
        emptyState.querySelector('p').textContent = 'Try refining your keyword query or changing the selected category filter.';
        return;
    }

    emptyState.style.display = 'none';
    timeline.innerHTML = '';
    
    // 3. Group by Date
    const groups = {};
    filteredItems.forEach(item => {
        if (!groups[item.date]) {
            groups[item.date] = [];
        }
        groups[item.date].push(item);
    });

    // 4. Build DOM
    Object.keys(groups).forEach(date => {
        const dateGroup = document.createElement('section');
        dateGroup.className = 'timeline-date-group';
        
        // Date Header
        const relativeTime = getRelativeTimeString(date);
        const headerHtml = `
            <div class="date-header">
                <h2 class="date-title">${date}</h2>
                ${relativeTime ? `<span class="date-relative">${relativeTime}</span>` : ''}
                <div class="date-line"></div>
            </div>
        `;
        dateGroup.innerHTML = headerHtml;
        
        // Card list container
        const cardList = document.createElement('div');
        cardList.className = 'card-list';
        
        groups[date].forEach(item => {
            const isSelected = selectedItems.has(item.id);
            const card = document.createElement('div');
            card.className = `update-card ${isSelected ? 'selected' : ''}`;
            card.dataset.id = item.id;
            
            // Icon selection code
            const checkIcon = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
            
            card.innerHTML = `
                <div class="card-header">
                    <span class="badge badge-${item.category}">${item.category}</span>
                    <div class="selection-container" title="Select to Tweet">
                        <div class="custom-checkbox">
                            ${checkIcon}
                        </div>
                    </div>
                </div>
                <div class="card-content">
                    ${item.htmlContent}
                </div>
                <div class="card-footer">
                    <div class="card-links">
                        <a href="${item.link}" target="_blank" rel="noopener" class="card-link" title="Open official GCP documentation">
                            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>
                            <span>Official Release Page</span>
                        </a>
                    </div>
                    <div class="action-buttons">
                        <button class="btn-card-action copy-btn" title="Copy markdown snippet">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                        </button>
                        <button class="btn-card-action tweet-btn" title="Tweet this update">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                        </button>
                    </div>
                </div>
            `;
            
            // Attach card events
            // 1. Toggle select when checkbox is clicked
            const checkbox = card.querySelector('.selection-container');
            checkbox.addEventListener('click', (e) => {
                e.stopPropagation(); // Stop trigger general card click
                toggleSelectItem(item.id);
            });
            
            // 2. Direct Tweet
            const tweetBtn = card.querySelector('.tweet-btn');
            tweetBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                openTweetComposer([item]);
            });
            
            // 3. Copy markdown snippet
            const copyBtn = card.querySelector('.copy-btn');
            copyBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                copyMarkdownSnippet(item);
            });
            
            cardList.appendChild(card);
        });
        
        dateGroup.appendChild(cardList);
        timeline.appendChild(dateGroup);
    });

    timeline.style.display = 'flex';
}

// Toggle selection of item
function toggleSelectItem(id) {
    if (selectedItems.has(id)) {
        selectedItems.delete(id);
        document.querySelector(`.update-card[data-id="${id}"]`)?.classList.remove('selected');
    } else {
        selectedItems.add(id);
        document.querySelector(`.update-card[data-id="${id}"]`)?.classList.add('selected');
    }
    updateSelectionBanner();
}

// Clear all selections
function clearSelection() {
    selectedItems.clear();
    document.querySelectorAll('.update-card.selected').forEach(card => card.classList.remove('selected'));
    updateSelectionBanner();
}

// Update selection banner counters & visibilities
function updateSelectionBanner() {
    const size = selectedItems.size;
    if (size > 0) {
        selectedCountSpan.textContent = size;
        selectionBanner.style.display = 'flex';
    } else {
        selectionBanner.style.display = 'none';
    }
}

// Open Tweet Modal with precomposed text
function openTweetComposer(items) {
    if (items.length === 0) return;
    
    let tweetText = "";
    
    if (items.length === 1) {
        const item = items[0];
        const plainText = stripHtml(item.htmlContent);
        const icon = getCategoryIcon(item.category);
        const cleanDate = item.date;
        const categoryLabel = item.category.toUpperCase();
        
        // Structure: 🚀 BQ FEATURE (June 15, 2026): "Use Gemini Cloud Assist..." Read more: URL
        // Reserve length for links and wrapping text
        const prefix = `${icon} BQ ${categoryLabel} (${cleanDate}): "`;
        const suffix = `"\nRead details: ${item.link} #BigQuery`;
        const reservedLen = prefix.length + suffix.length;
        const maxContentLen = 280 - reservedLen - 3; // 3 for ellipsis
        
        let content = plainText;
        if (plainText.length > maxContentLen) {
            content = plainText.substring(0, maxContentLen).trim() + "...";
        }
        
        tweetText = `${prefix}${content}${suffix}`;
    } else {
        // Multi-select digest
        const cleanDate = items[0].date;
        let prefix = `📊 BigQuery Digest (${cleanDate}):\n`;
        let suffix = `\nSource: https://cloud.google.com/bigquery/docs/release-notes #BigQuery`;
        
        let bodyItems = [];
        items.forEach((item, index) => {
            const icon = getCategoryIcon(item.category);
            const plainText = stripHtml(item.htmlContent);
            const listIndicator = `${index + 1}️⃣ ${icon} `;
            
            // Squeeze content to fit in multi tweet
            const maxItemLen = Math.floor((280 - prefix.length - suffix.length) / items.length) - listIndicator.length - 4;
            let itemText = plainText;
            if (plainText.length > maxItemLen) {
                itemText = plainText.substring(0, maxItemLen).trim() + "...";
            }
            bodyItems.push(`${listIndicator}${itemText}`);
        });
        
        tweetText = `${prefix}${bodyItems.join('\n')}${suffix}`;
    }
    
    // Set textarea value and trigger count
    tweetTextarea.value = tweetText;
    updateCharCounter();
    
    // Show Modal
    tweetModal.classList.add('active');
    tweetTextarea.focus();
}

function closeTweetModal() {
    tweetModal.classList.remove('active');
}

// Publish to Twitter / X Web Intent
publishTweetBtn.addEventListener('click', () => {
    const text = tweetTextarea.value;
    const tweetUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
    window.open(tweetUrl, '_blank');
    closeTweetModal();
    showToast('Redirected to X (Twitter) composer.', 'success');
});

// Update characters counts inside Modal
function updateCharCounter() {
    const len = tweetTextarea.value.length;
    charCountSpan.textContent = len;
    
    // Visual indicators
    if (len > 280) {
        charCountSpan.className = 'tweet-char-counter danger';
        publishTweetBtn.disabled = true;
        publishTweetBtn.style.opacity = '0.5';
        publishTweetBtn.style.pointerEvents = 'none';
    } else if (len > 260) {
        charCountSpan.className = 'tweet-char-counter warning';
        publishTweetBtn.disabled = false;
        publishTweetBtn.style.opacity = '1';
        publishTweetBtn.style.pointerEvents = 'auto';
    } else {
        charCountSpan.className = 'tweet-char-counter';
        publishTweetBtn.disabled = false;
        publishTweetBtn.style.opacity = '1';
        publishTweetBtn.style.pointerEvents = 'auto';
    }
}

// Copy markdown formatted text to clipboard
async function copyMarkdownSnippet(item) {
    const plainText = stripHtml(item.htmlContent);
    const categoryLabel = item.category.toUpperCase();
    const markdown = `**BigQuery ${categoryLabel} Update (${item.date})**\n\n${plainText}\n\n[Official Documentation](${item.link})`;
    
    try {
        await navigator.clipboard.writeText(markdown);
        showToast('Markdown snippet copied to clipboard!', 'success');
    } catch (err) {
        console.error('Copy failed:', err);
        showToast('Failed to copy. Clipboard permissions denied.', 'error');
    }
}

// Helpers
function showLoading(isLoading) {
    if (isLoading) {
        refreshIcon.classList.add('spinning');
        refreshText.textContent = 'Syncing...';
        refreshBtn.disabled = true;
        skeletonLoader.style.display = 'block';
        timeline.style.display = 'none';
        emptyState.style.display = 'none';
    } else {
        refreshIcon.classList.remove('spinning');
        refreshText.textContent = 'Refresh Feed';
        refreshBtn.disabled = false;
        skeletonLoader.style.display = 'none';
    }
}

function showToast(message, type = 'success', duration = 3000) {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let icon = '';
    if (type === 'success') icon = '✅ ';
    if (type === 'warning') icon = '⚠️ ';
    if (type === 'error') icon = '❌ ';
    
    toast.innerHTML = `
        <div style="display: flex; align-items: center; gap: 0.5rem;">
            <span>${icon}</span>
            <span>${message}</span>
        </div>
        <button class="toast-close">&times;</button>
    `;
    
    // Close toast button
    toast.querySelector('.toast-close').addEventListener('click', () => {
        toast.style.animation = 'slideOut 0.2s ease forwards';
        setTimeout(() => toast.remove(), 200);
    });
    
    toastContainer.appendChild(toast);
    
    // Auto-remove after duration
    setTimeout(() => {
        if (toast.parentNode) {
            toast.style.animation = 'slideOut 0.2s ease forwards';
            setTimeout(() => toast.remove(), 200);
        }
    }, duration);
}

// CSS slideOut injector style support
const slideOutStyle = document.createElement('style');
slideOutStyle.textContent = `
@keyframes slideOut {
    from { transform: translateX(0); opacity: 1; }
    to { transform: translateX(100%); opacity: 0; }
}
`;
document.head.appendChild(slideOutStyle);

// Parse category enum into an emoji icon
function getCategoryIcon(category) {
    switch(category) {
        case 'feature': return '🚀';
        case 'change': return '⚡';
        case 'issue': return '🛠️';
        case 'deprecation': return '⚠️';
        default: return '⚡';
    }
}

// HTML stripper helper (keeps inline structure clean for Tweet text)
function stripHtml(html) {
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = html;
    
    // Format list items cleanly
    const lis = tempDiv.querySelectorAll('li');
    lis.forEach(li => {
        li.innerHTML = `• ${li.textContent}\n`;
    });
    
    // Format code blocks
    const codes = tempDiv.querySelectorAll('code');
    codes.forEach(c => {
        c.innerHTML = `\`${c.textContent}\``;
    });

    const paragraphs = tempDiv.querySelectorAll('p');
    paragraphs.forEach(p => {
        p.innerHTML = `${p.textContent}\n`;
    });

    return tempDiv.textContent.replace(/\n\s*\n/g, '\n').trim();
}

// Relative times generator
function getRelativeTimeString(dateStr) {
    try {
        const months = {
            'january': 0, 'february': 1, 'march': 2, 'april': 3, 'may': 4, 'june': 5,
            'july': 6, 'august': 7, 'september': 8, 'october': 9, 'november': 10, 'december': 11,
            'jan': 0, 'feb': 1, 'mar': 2, 'apr': 3, 'may': 4, 'jun': 5,
            'jul': 6, 'aug': 7, 'sep': 8, 'oct': 9, 'nov': 10, 'dec': 11
        };
        
        // dateStr is like "June 15, 2026"
        const parts = dateStr.replace(',', '').split(/\s+/);
        if (parts.length < 3) return "";
        
        const monthName = parts[0].toLowerCase();
        const day = parseInt(parts[1], 10);
        const year = parseInt(parts[2], 10);
        
        const month = months[monthName];
        if (month === undefined || isNaN(day) || isNaN(year)) return "";
        
        const date = new Date(year, month, day);
        const now = new Date();
        
        // Reset time component for accurate day count
        date.setHours(0,0,0,0);
        now.setHours(0,0,0,0);
        
        const diffTime = now.getTime() - date.getTime();
        const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays === 0) return "Today";
        if (diffDays === 1) return "Yesterday";
        if (diffDays > 1 && diffDays < 7) return `${diffDays} days ago`;
        if (diffDays >= 7 && diffDays < 30) {
            const weeks = Math.floor(diffDays / 7);
            return `${weeks} week${weeks > 1 ? 's' : ''} ago`;
        }
        if (diffDays >= 30 && diffDays < 365) {
            const m = Math.floor(diffDays / 30);
            return `${m} month${m > 1 ? 's' : ''} ago`;
        }
        return "";
    } catch (e) {
        console.error('Error parsing date relative string:', e);
        return "";
    }
}
