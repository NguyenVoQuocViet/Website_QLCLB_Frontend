// ============================================
// Utility Functions
// ============================================

// ---- Toast Notifications ----
function showToast(message, type = 'info') {
    let container = document.querySelector('.toast-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    toast.innerHTML = `<span>${icons[type] || 'ℹ'}</span><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('hide');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ---- Alert in form ----
function showAlert(elementId, message, type = 'error') {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.className = `alert alert-${type} show`;
    el.textContent = message;
}

function hideAlert(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.className = 'alert';
    el.textContent = '';
}

// ---- Loading Overlay ----
function showLoading() {
    let overlay = document.querySelector('.loading-overlay');
    if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'loading-overlay';
        overlay.innerHTML = '<div class="spinner"></div>';
        document.body.appendChild(overlay);
    }
    overlay.classList.add('show');
}

function hideLoading() {
    const overlay = document.querySelector('.loading-overlay');
    if (overlay) overlay.classList.remove('show');
}

// ---- Confirm Dialog ----
function showConfirm(message) {
    return new Promise((resolve) => {
        const overlay = document.createElement('div');
        overlay.className = 'modal-overlay show confirm-dialog';
        overlay.innerHTML = `
            <div class="modal">
                <div class="modal-body" style="padding:32px; text-align:center;">
                    <div class="confirm-icon">⚠️</div>
                    <div class="confirm-message">${message}</div>
                    <div style="display:flex; gap:10px; justify-content:center;">
                        <button class="btn btn-secondary" id="confirmNo">Hủy</button>
                        <button class="btn btn-danger" id="confirmYes">Xác nhận</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(overlay);

        overlay.querySelector('#confirmYes').onclick = () => {
            overlay.remove();
            resolve(true);
        };
        overlay.querySelector('#confirmNo').onclick = () => {
            overlay.remove();
            resolve(false);
        };
    });
}

// ---- Modal Helpers ----
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('show');
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('show');
}

// ---- Date Formatting ----
function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });
}

function formatDateTime(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function toInputDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toISOString().split('T')[0];
}

// ---- Sidebar Toggle (Mobile) ----
function initSidebar() {
    const hamburger = document.querySelector('.hamburger');
    const sidebar = document.querySelector('.sidebar');
    const overlay = document.querySelector('.sidebar-overlay');

    if (hamburger) {
        hamburger.addEventListener('click', () => {
            sidebar.classList.toggle('open');
            overlay.classList.toggle('show');
        });
    }

    if (overlay) {
        overlay.addEventListener('click', () => {
            sidebar.classList.remove('open');
            overlay.classList.remove('show');
        });
    }
}

// ---- Set active nav item ----
function setActiveNav(page) {
    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.remove('active');
        if (item.getAttribute('data-page') === page) {
            item.classList.add('active');
        }
    });
}

// ---- Init user info in sidebar ----
function initUserInfo() {
    const user = getUser();
    if (!user) return;

    const nameEl = document.querySelector('.user-name');
    const idEl = document.querySelector('.user-id');
    const avatarEl = document.querySelector('.user-avatar');

    if (nameEl) nameEl.textContent = user.fullName || 'Người dùng';
    if (idEl) idEl.textContent = user.mssv || '';
    if (avatarEl) {
        if (user.avatarPath) {
            avatarEl.innerHTML = `<img src="${user.avatarPath}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
        } else {
            const initials = (user.fullName || 'U').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase();
            avatarEl.textContent = initials;
        }
    }
}

// ---- Upload avatar from sidebar ----
async function uploadSidebarAvatar(input) {
    const file = input.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
        showToast('Vui lòng chọn file ảnh', 'error');
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        showToast('Ảnh quá lớn, tối đa 5MB', 'error');
        return;
    }

    try {
        const base64 = await compressImage(file, 150, 0.7);
        const user = getUser();
        if (!user || !user.id) {
            showToast('Không tìm thấy thông tin tài khoản', 'error');
            return;
        }

        showLoading();
        await MemberAPI.update(user.id, { avatarPath: base64 });

        // Update local storage
        user.avatarPath = base64;
        setUser(user);

        // Update UI
        const avatarEl = document.querySelector('.user-avatar');
        if (avatarEl) {
            avatarEl.innerHTML = `<img src="${base64}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
        }

        showToast('Đổi avatar thành công!', 'success');
    } catch (error) {
        showToast('Lỗi đổi avatar: ' + error.message, 'error');
    }
    hideLoading();
    input.value = '';
}

// ---- Convert file to base64 ----
function compressImage(file, maxSize = 150, quality = 0.7) {
    return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
            URL.revokeObjectURL(url);
            const canvas = document.createElement('canvas');
            let w = img.width, h = img.height;
            if (w > h) { if (w > maxSize) { h = Math.round(h * maxSize / w); w = maxSize; } }
            else { if (h > maxSize) { w = Math.round(w * maxSize / h); h = maxSize; } }
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không thể đọc ảnh')); };
        img.src = url;
    });
}

// ---- Role-based Access Control ----
let _userRoleName = null;

// Apply cached role immediately to prevent sidebar flicker
(function applyRoleFromCache() {
    try {
        const raw = localStorage.getItem('user');
        if (!raw) return;
        const user = JSON.parse(raw);
        const role = (user?.roleName || '').toLowerCase();
        if (role === 'admin' || role === 'quản trị viên') {
            document.documentElement.classList.add('role-admin-cached');
            document.body?.classList.add('role-admin');
        }
    } catch (e) {}
})();

async function resolveUserRole() {
    const user = getUser();
    if (!user || !user.id) return 'Thành viên';
    // Always fetch fresh data to get latest avatarPath + roleName
    try {
        const member = await MemberAPI.getById(user.id);
        const roleName = member.roleId?.roleName || 'Thành viên';
        user.roleName = roleName;
        if (member.avatarPath) user.avatarPath = member.avatarPath;
        if (member.className) user.className = member.className;
        if (member.email) user.email = member.email;
        if (member.status) user.status = member.status;
        setUser(user);
        _userRoleName = roleName;
        // Re-render sidebar avatar with fresh data
        initUserInfo();
        return roleName;
    } catch (e) {
        _userRoleName = user.roleName || 'Thành viên';
        return _userRoleName;
    }
}

function getUserRoleName() {
    if (_userRoleName) return _userRoleName;
    const user = getUser();
    return user?.roleName || 'Thành viên';
}

function isAdmin() {
    const role = getUserRoleName().toLowerCase();
    return role === 'admin' || role === 'quản trị viên';
}

async function initRoleRestrictions() {
    await resolveUserRole();
    if (isAdmin()) {
        document.body.classList.add('role-admin');
    } else {
        document.body.classList.add('role-member');
    }
}

// ---- Profile Modal ----
function openProfileModal() {
    const user = getUser();
    if (!user) return;

    // Remove existing modal if any
    let overlay = document.getElementById('profileModal');
    if (overlay) overlay.remove();

    const avatarHtml = user.avatarPath
        ? `<img src="${user.avatarPath}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`
        : `<span style="font-size:32px;font-weight:700;color:var(--white);">${(user.fullName || 'U').split(' ').map(w => w[0]).join('').substring(0,2).toUpperCase()}</span>`;

    overlay = document.createElement('div');
    overlay.className = 'modal-overlay show';
    overlay.id = 'profileModal';
    overlay.innerHTML = `
        <div class="modal" style="max-width:440px">
            <div class="modal-header">
                <h3>Thông tin tài khoản</h3>
                <button class="modal-close" onclick="document.getElementById('profileModal').classList.remove('show')">✕</button>
            </div>
            <div class="modal-body" style="padding:24px;text-align:center;">
                <div class="detail-avatar" style="cursor:pointer" title="Bấm để đổi avatar" onclick="document.getElementById('profileAvatarInput').click()">
                    ${avatarHtml}
                </div>
                <div style="margin-top:8px;">
                    <button class="btn btn-secondary btn-sm" onclick="document.getElementById('profileAvatarInput').click()">📷 Đổi avatar</button>
                </div>
                <input type="file" id="profileAvatarInput" accept="image/*" style="display:none" onchange="uploadProfileAvatar(this)">
                <h3 style="margin:16px 0 4px;font-size:20px;">${escapeHtml(user.fullName)}</h3>
                <p style="color:var(--text-secondary);margin:0 0 16px;">${escapeHtml(user.mssv)}</p>
                <div class="detail-info-grid">
                    <div class="detail-info-item">
                        <span class="detail-label">Lớp</span>
                        <span class="detail-value">${escapeHtml(user.className || '—')}</span>
                    </div>
                    <div class="detail-info-item">
                        <span class="detail-label">Email</span>
                        <span class="detail-value">${escapeHtml(user.email || '—')}</span>
                    </div>
                    <div class="detail-info-item">
                        <span class="detail-label">Vai trò</span>
                        <span class="detail-value"><span class="badge badge-info">${escapeHtml(user.roleName || 'Chưa gán')}</span></span>
                    </div>
                    <div class="detail-info-item">
                        <span class="detail-label">Trạng thái</span>
                        <span class="detail-value"><span class="badge ${user.status === 'Hoạt động' ? 'badge-success' : 'badge-secondary'}">${escapeHtml(user.status || 'N/A')}</span></span>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
}

async function uploadProfileAvatar(input) {
    const file = input.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
        showToast('Vui lòng chọn file ảnh', 'error');
        input.value = '';
        return;
    }
    if (file.size > 5 * 1024 * 1024) {
        showToast('Ảnh quá lớn, tối đa 5MB', 'error');
        input.value = '';
        return;
    }
    try {
        showLoading();
        const base64 = await compressImage(file, 150, 0.7);
        const user = getUser();
        await MemberAPI.update(user.id, { avatarPath: base64 });
        user.avatarPath = base64;
        setUser(user);
        initUserInfo();
        showToast('Đổi avatar thành công!', 'success');
        // Refresh profile modal
        document.getElementById('profileModal')?.remove();
        openProfileModal();
    } catch (error) {
        showToast('Lỗi đổi avatar: ' + error.message, 'error');
    }
    hideLoading();
    input.value = '';
}

// ---- Password Toggle ----
function togglePasswordVisibility(inputId, btn) {
    const input = document.getElementById(inputId);
    if (!input) return;
    if (input.type === 'password') {
        input.type = 'text';
        btn.textContent = '🙈';
    } else {
        input.type = 'password';
        btn.textContent = '👁️';
    }
}

// ---- Debounce ----
function debounce(func, wait = 300) {
    let timeout;
    return function (...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}

// ---- Escape HTML ----
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ---- Dark Mode ----
function initDarkMode() {
    const saved = localStorage.getItem('darkMode');
    if (saved === '1') {
        document.documentElement.setAttribute('data-theme', 'dark');
    }
    updateDarkModeBtn();
}

function toggleDarkMode() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    if (isDark) {
        document.documentElement.removeAttribute('data-theme');
        localStorage.setItem('darkMode', '0');
    } else {
        document.documentElement.setAttribute('data-theme', 'dark');
        localStorage.setItem('darkMode', '1');
    }
    updateDarkModeBtn();
}

function updateDarkModeBtn() {
    const btn = document.getElementById('darkModeToggle');
    if (!btn) return;
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    btn.textContent = isDark ? '☀️' : '🌙';
    btn.title = isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối';
}
