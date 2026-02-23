// ============================================
// Sidebar Component - Generates sidebar HTML
// ============================================

function generateSidebar() {
    return `
    <div class="sidebar-overlay"></div>
    <aside class="sidebar">
        <div class="sidebar-header">
            <a href="dashboard.html" class="sidebar-logo-row" title="Về trang tổng quan" style="text-decoration:none;display:flex;align-items:center;gap:12px;">
                <img src="img/logoCLBTin.jpg" alt="Logo" class="sidebar-logo">
                <div>
                    <h1>CLB TIN HỌC</h1>
                    <p>Quản Lý Câu Lạc Bộ</p>
                </div>
            </a>
        </div>
        <nav class="sidebar-nav">
            <div class="nav-section">
                <div class="nav-section-title">Tổng quan</div>
                <a href="dashboard.html" class="nav-item" data-page="dashboard">
                    <span class="nav-icon">📊</span>
                    <span class="nav-text">Tổng quan</span>
                </a>
            </div>
            <div class="nav-section">
                <div class="nav-section-title">Quản lý</div>
                <a href="members.html" class="nav-item" data-page="members">
                    <span class="nav-icon">🧑‍🤝‍🧑</span>
                    <span class="nav-text">Thành viên</span>
                </a>
                <a href="sessions.html" class="nav-item" data-page="sessions">
                    <span class="nav-icon">📅</span>
                    <span class="nav-text">Buổi sinh hoạt</span>
                </a>
                <a href="role-sessions.html" class="nav-item admin-only" data-page="role-sessions">
                    <span class="nav-icon">🏷️</span>
                    <span class="nav-text">Vai trò</span>
                </a>
            </div>
        </nav>
        <div class="sidebar-footer">
            <div class="sidebar-user" style="cursor:pointer" onclick="openProfileModal()" title="Xem thông tin tài khoản">
                <div class="user-avatar" id="sidebarAvatar">
                    U
                </div>
                <div class="user-info">
                    <div class="user-name">Người dùng</div>
                    <div class="user-id">MSSV</div>
                </div>
            </div>
            <button class="btn-logout" onclick="AuthAPI.logout()" style="margin-top:8px;">
                <span>🚪</span> <span class="nav-text">Đăng xuất</span>
            </button>
        </div>
    </aside>`;
}

// Toggle sidebar collapse/expand
function toggleSidebar() {
    const sidebar = document.querySelector('.sidebar');
    const mainContent = document.querySelector('.main-content');
    const isCollapsed = sidebar.classList.toggle('collapsed');
    
    // Save state
    localStorage.setItem('sidebarCollapsed', isCollapsed ? '1' : '0');
}

// Restore sidebar state from localStorage
function restoreSidebarState() {
    const collapsed = localStorage.getItem('sidebarCollapsed') === '1';
    if (collapsed) {
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) sidebar.classList.add('collapsed');
    }
}

// Inject sidebar into page
function initLayout(activePage) {
    const layoutEl = document.querySelector('.app-layout');
    if (layoutEl) {
        layoutEl.insertAdjacentHTML('afterbegin', generateSidebar());
        setActiveNav(activePage);
        initSidebar();
        initUserInfo();
        restoreSidebarState();
        if (typeof initDarkMode === 'function') initDarkMode();
    }
}
