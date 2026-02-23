// role-sessions.js - Role Sessions (Vai trò buổi học) management page logic

if (!requireAuth()) throw new Error('Not authenticated');
initLayout('role-sessions');

let allRoleSessions = [];
let filteredRoleSessions = [];

// ---- Load & Render ----
async function loadRoleSessions() {
    try {
        showLoading();
        allRoleSessions = await RoleSessionAPI.getAll();
        applyFilter();
    } catch (err) {
        showToast('Không thể tải danh sách vai trò: ' + err.message, 'error');
    } finally {
        hideLoading();
    }
}

function applyFilter() {
    const keyword = (document.getElementById('searchInput').value || '').trim().toLowerCase();
    filteredRoleSessions = allRoleSessions.filter(rs =>
        rs.roleSessionName.toLowerCase().includes(keyword)
    );
    renderTable();
}

function renderTable() {
    const tbody = document.getElementById('roleSessionsTable');
    if (!filteredRoleSessions.length) {
        tbody.innerHTML = `<tr><td colspan="3" style="text-align:center;padding:40px;color:var(--gray-400)">Không tìm thấy vai trò nào</td></tr>`;
        return;
    }
    tbody.innerHTML = filteredRoleSessions.map((rs, idx) => {
        return `
        <tr>
            <td>${idx + 1}</td>
            <td><strong>${escapeHtml(rs.roleSessionName)}</strong></td>
            <td>
                <div class="action-buttons">
                    <button class="btn btn-sm btn-outline" onclick="openEditRoleSessionModal('${rs._id}')" title="Sửa">✏️</button>
                    <button class="btn btn-sm btn-danger" onclick="openDeleteConfirm('${rs._id}')" title="Xóa">🗑️</button>
                </div>
            </td>
        </tr>`;
    }).join('');
}

// ---- Search ----
document.getElementById('searchInput').addEventListener('input', debounce(() => {
    applyFilter();
}, 300));

// ---- Add / Edit Modal ----
function openAddRoleSessionModal() {
    document.getElementById('roleSessionModalTitle').textContent = 'Thêm vai trò';
    document.getElementById('roleSessionId').value = '';
    document.getElementById('roleSessionName').value = '';
    document.getElementById('roleSessionFormAlert').style.display = 'none';
    openModal('roleSessionModal');
    document.getElementById('roleSessionName').focus();
}

function openEditRoleSessionModal(id) {
    const rs = allRoleSessions.find(r => r._id === id);
    if (!rs) return;
    document.getElementById('roleSessionModalTitle').textContent = 'Sửa vai trò';
    document.getElementById('roleSessionId').value = rs._id;
    document.getElementById('roleSessionName').value = rs.roleSessionName;
    document.getElementById('roleSessionFormAlert').style.display = 'none';
    openModal('roleSessionModal');
    document.getElementById('roleSessionName').focus();
}

async function saveRoleSession() {
    const id = document.getElementById('roleSessionId').value;
    const name = document.getElementById('roleSessionName').value.trim();
    const alertEl = document.getElementById('roleSessionFormAlert');

    if (!name) {
        alertEl.textContent = 'Vui lòng nhập tên vai trò.';
        alertEl.className = 'alert alert-danger';
        alertEl.style.display = 'block';
        return;
    }

    try {
        showLoading();
        if (id) {
            await RoleSessionAPI.update(id, { roleSessionName: name });
            showToast('Cập nhật vai trò thành công!', 'success');
        } else {
            await RoleSessionAPI.create({ roleSessionName: name });
            showToast('Thêm vai trò thành công!', 'success');
        }
        closeModal('roleSessionModal');
        await loadRoleSessions();
    } catch (err) {
        alertEl.textContent = err.message || 'Có lỗi xảy ra.';
        alertEl.className = 'alert alert-danger';
        alertEl.style.display = 'block';
    } finally {
        hideLoading();
    }
}

// ---- Delete ----
let pendingDeleteId = null;

function openDeleteConfirm(id) {
    const rs = allRoleSessions.find(r => r._id === id);
    if (!rs) return;
    pendingDeleteId = id;
    document.getElementById('deleteRoleName').textContent = rs.roleSessionName;
    openModal('deleteConfirmModal');
}

async function confirmDeleteRoleSession() {
    if (!pendingDeleteId) return;
    try {
        showLoading();
        await RoleSessionAPI.delete(pendingDeleteId);
        showToast('Đã xóa vai trò thành công!', 'success');
        closeModal('deleteConfirmModal');
        pendingDeleteId = null;
        await loadRoleSessions();
    } catch (err) {
        showToast('Xóa thất bại: ' + err.message, 'error');
    } finally {
        hideLoading();
    }
}

// ---- Enter key submit in modal ----
document.getElementById('roleSessionForm').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        saveRoleSession();
    }
});

// ---- Access control: admin-only page ----
initRoleRestrictions().then(() => {
    if (!isAdmin()) {
        document.querySelector('.page-content').innerHTML = `
            <div class="card" style="padding:60px;text-align:center;">
                <h3 style="color:var(--danger);margin-bottom:12px;">⛔ Không có quyền truy cập</h3>
                <p style="color:var(--gray-500);">Trang này chỉ dành cho quản trị viên.</p>
                <a href="dashboard.html" class="btn btn-primary" style="margin-top:20px;">← Về trang tổng quan</a>
            </div>`;
        return;
    }
    loadRoleSessions();
});
