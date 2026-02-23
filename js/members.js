// members.js - Members page logic

if (!requireAuth()) throw new Error('Not authenticated');
initLayout('members');

let currentPage = 1;
const pageLimit = 10;
let allRoles = [];
let allMembersData = [];
let memberSortAsc = true;

// Load roles for select + filter
async function loadRoles() {
    try {
        allRoles = await RoleAPI.getAll();
        const select = document.getElementById('memberRole');
        select.innerHTML = '<option value="">-- Chọn vai trò --</option>';
        allRoles.forEach(r => {
            select.innerHTML += `<option value="${r._id}">${escapeHtml(r.roleName)}</option>`;
        });
        const filter = document.getElementById('roleFilter');
        filter.innerHTML = '<option value="">Tất cả vai trò</option>';
        allRoles.forEach(r => {
            filter.innerHTML += `<option value="${r._id}">${escapeHtml(r.roleName)}</option>`;
        });
    } catch (e) {
        console.error('Load roles error:', e);
    }
}

// Fetch all members once
async function fetchAllMembers() {
    const data = await MemberAPI.getAll(1, 1000);
    allMembersData = data.members || [];
}

// Filter + sort
function getFilteredMembers() {
    const keyword = document.getElementById('searchInput').value.trim().toLowerCase();
    const roleId = document.getElementById('roleFilter').value;
    let list = [...allMembersData];
    if (keyword) {
        list = list.filter(m =>
            (m.fullName || '').toLowerCase().includes(keyword) ||
            (m.mssv || '').toLowerCase().includes(keyword)
        );
    }
    if (roleId) {
        list = list.filter(m => (m.roleId?._id || m.roleId) === roleId);
    }
    list.sort((a, b) => {
        const nameA = (a.fullName || '').split(' ').pop();
        const nameB = (b.fullName || '').split(' ').pop();
        const cmp = nameA.localeCompare(nameB, 'vi');
        return memberSortAsc ? cmp : -cmp;
    });
    return list;
}

// Render with client-side pagination
function renderMembers(page = 1) {
    currentPage = page;
    const tbody = document.getElementById('membersTable');
    const _admin = isAdmin();
    const colCount = _admin ? 8 : 7;
    const filtered = getFilteredMembers();
    const totalMembers = filtered.length;
    const totalPages = Math.max(1, Math.ceil(totalMembers / pageLimit));
    if (currentPage > totalPages) currentPage = totalPages;
    const start = (currentPage - 1) * pageLimit;
    const members = filtered.slice(start, start + pageLimit);

    if (members.length === 0) {
        const keyword = document.getElementById('searchInput').value.trim();
        tbody.innerHTML = `<tr><td colspan="${colCount}">
            <div class="empty-state"><div class="empty-icon">👥</div>
            <h4>Không có thành viên nào</h4>
            <p>${keyword ? 'Không tìm thấy kết quả phù hợp' : 'Chưa có thành viên nào'}</p></div>
        </td></tr>`;
    } else {
        tbody.innerHTML = members.map(m => {
            const avatarHtml = m.avatarPath
                ? `<img src="${m.avatarPath}" alt="" class="member-avatar-img">`
                : `<span class="member-avatar-initials">${(m.fullName || 'U').split(' ').map(w => w[0]).join('').substring(0,2).toUpperCase()}</span>`;
            return `
            <tr style="cursor:pointer" onclick="viewMemberDetail('${m._id}')">
                <td><div class="member-avatar-sm">${avatarHtml}</div></td>
                <td><strong>${escapeHtml(m.mssv)}</strong></td>
                <td>${escapeHtml(m.fullName)}</td>
                <td>${escapeHtml(m.className || '—')}</td>
                <td>${escapeHtml(m.email || '—')}</td>
                <td><span class="badge badge-info">${m.roleId?.roleName ? escapeHtml(m.roleId.roleName) : 'Chưa gán'}</span></td>
                <td><span class="badge ${m.status === 'Hoạt động' ? 'badge-success' : 'badge-secondary'}">${escapeHtml(m.status || 'N/A')}</span></td>
                ${_admin ? `<td><div class="table-actions">
                    <button class="btn btn-warning btn-sm" onclick="event.stopPropagation(); editMember('${m._id}')">📝 Sửa</button>
                    <button class="btn btn-danger btn-sm" onclick="event.stopPropagation(); deleteMember('${m._id}')">🗑️ Xóa</button>
                </div></td>` : ''}
            </tr>`;
        }).join('');
    }

    document.getElementById('paginationInfo').textContent =
        `Trang ${currentPage} / ${totalPages} (${totalMembers} thành viên)`;
    renderPagination(totalPages, currentPage);
}

function applyMemberFilters() { renderMembers(1); }

function toggleMemberSort() {
    memberSortAsc = !memberSortAsc;
    document.getElementById('memberSortBtn').textContent = memberSortAsc ? 'Tên A→Z' : 'Tên Z→A';
    renderMembers(1);
}

async function loadMembers() {
    const tbody = document.getElementById('membersTable');
    const colCount = isAdmin() ? 8 : 7;
    tbody.innerHTML = `<tr><td colspan="${colCount}"><div class="loading-spinner"><div class="spinner"></div></div></td></tr>`;
    await fetchAllMembers();
    renderMembers(1);
}

// Pagination renderer
function renderPagination(totalPages, current) {
    const container = document.getElementById('pagination');
    if (totalPages <= 1) { container.innerHTML = ''; return; }

    let html = `<button ${current <= 1 ? 'disabled' : ''} onclick="renderMembers(${current - 1})">‹</button>`;

    for (let i = 1; i <= totalPages; i++) {
        if (i === 1 || i === totalPages || (i >= current - 1 && i <= current + 1)) {
            html += `<button class="${i === current ? 'active' : ''}" onclick="renderMembers(${i})">${i}</button>`;
        } else if (i === current - 2 || i === current + 2) {
            html += `<button disabled>…</button>`;
        }
    }

    html += `<button ${current >= totalPages ? 'disabled' : ''} onclick="renderMembers(${current + 1})">›</button>`;
    container.innerHTML = html;
}

// Search
document.getElementById('searchInput').addEventListener('input', debounce(() => {
    renderMembers(1);
}, 400));

// Open Add modal
function openAddMemberModal() {
    document.getElementById('memberModalTitle').textContent = 'Thêm thành viên';
    document.getElementById('memberForm').reset();
    document.getElementById('memberId').value = '';
    document.getElementById('passwordGroup').style.display = 'block';
    document.getElementById('confirmPasswordGroup').style.display = 'block';
    document.getElementById('memberPassword').required = true;
    document.getElementById('memberPasswordConfirm').required = true;
    document.getElementById('roleRequiredMark').style.display = 'inline';
    hideAlert('memberFormAlert');
    openModal('memberModal');
}

// Edit member
async function editMember(id) {
    showLoading();
    try {
        const member = await MemberAPI.getById(id);
        document.getElementById('memberModalTitle').textContent = 'Chỉnh sửa thành viên';
        document.getElementById('memberId').value = member._id;
        document.getElementById('memberMssv').value = member.mssv || '';
        document.getElementById('memberFullName').value = member.fullName || '';
        document.getElementById('memberClassName').value = member.className || '';
        document.getElementById('memberEmail').value = member.email || '';
        document.getElementById('memberRole').value = member.roleId?._id || member.roleId || '';
        document.getElementById('memberStatus').value = member.status || 'Hoạt động';
        document.getElementById('passwordGroup').style.display = 'none';
        document.getElementById('confirmPasswordGroup').style.display = 'none';
        document.getElementById('memberPassword').required = false;
        document.getElementById('memberPasswordConfirm').required = false;
        document.getElementById('roleRequiredMark').style.display = 'none';
        hideAlert('memberFormAlert');
        openModal('memberModal');
    } catch (error) {
        showToast('Không thể tải thông tin thành viên: ' + error.message, 'error');
    }
    hideLoading();
}

// Save member (create or update)
async function saveMember() {
    hideAlert('memberFormAlert');
    const id = document.getElementById('memberId').value;
    const mssv = document.getElementById('memberMssv').value.trim();
    const fullName = document.getElementById('memberFullName').value.trim();
    const className = document.getElementById('memberClassName').value.trim();
    const email = document.getElementById('memberEmail').value.trim();
    const roleId = document.getElementById('memberRole').value;
    const status = document.getElementById('memberStatus').value;
    const password = document.getElementById('memberPassword').value;
    const passwordConfirm = document.getElementById('memberPasswordConfirm').value;

    if (!mssv || !fullName) {
        showAlert('memberFormAlert', 'Vui lòng nhập MSSV và Họ tên');
        return;
    }

    // Validate role for new member
    if (!id && !roleId) {
        showAlert('memberFormAlert', 'Vui lòng chọn vai trò cho thành viên mới');
        return;
    }

    // Validate password for new member
    if (!id) {
        if (!password) {
            showAlert('memberFormAlert', 'Vui lòng nhập mật khẩu cho thành viên mới');
            return;
        }
        if (password !== passwordConfirm) {
            showAlert('memberFormAlert', 'Mật khẩu nhập lại không khớp');
            return;
        }
    }

    const data = { mssv, fullName, className, email, status };
    if (roleId) data.roleId = roleId;
    if (!id && password) data.passwordHash = password;

    const btn = document.getElementById('saveMemberBtn');
    btn.disabled = true;
    btn.textContent = 'Đang lưu...';

    try {
        if (id) {
            await MemberAPI.update(id, data);
            showToast('Cập nhật thành viên thành công!', 'success');
        } else {
            await MemberAPI.create(data);
            showToast('Thêm thành viên thành công!', 'success');
        }
        closeModal('memberModal');
        loadMembers();
    } catch (error) {
        showAlert('memberFormAlert', error.message);
    }

    btn.disabled = false;
    btn.textContent = 'Lưu';
}

// Delete member
async function deleteMember(id) {
    const confirmed = await showConfirm('Bạn có chắc muốn xóa thành viên này?');
    if (!confirmed) return;

    showLoading();
    try {
        await MemberAPI.delete(id);
        showToast('Đã xóa thành viên thành công!', 'success');
        loadMembers();
    } catch (error) {
        showToast('Lỗi: ' + error.message, 'error');
    }
    hideLoading();
}

// View member detail
let viewingMemberId = null;
async function viewMemberDetail(id) {
    showLoading();
    try {
        const m = await MemberAPI.getById(id);
        viewingMemberId = id;
        const currentUser = getUser();
        const isOwner = currentUser && currentUser.id === m._id;

        const avatarHtml = m.avatarPath
            ? `<img src="${m.avatarPath}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`
            : `<span style="font-size:32px;font-weight:700;color:var(--white);">${(m.fullName || 'U').split(' ').map(w => w[0]).join('').substring(0,2).toUpperCase()}</span>`;

        const changeAvatarBtn = isOwner
            ? `<div style="margin-top:8px;"><button class="btn btn-secondary btn-sm" onclick="document.getElementById('memberAvatarInput').click()">📷 Đổi avatar</button></div>`
            : '';

        document.getElementById('memberDetailBody').innerHTML = `
            <div class="detail-avatar" ${isOwner ? 'style="cursor:pointer" title="Bấm để đổi avatar" onclick="document.getElementById(\'memberAvatarInput\').click()"' : ''}>
                ${avatarHtml}
            </div>
            ${changeAvatarBtn}
            <h3 style="margin:16px 0 4px;font-size:20px;">${escapeHtml(m.fullName)}</h3>
            <p style="color:var(--text-secondary);margin:0 0 16px;">${escapeHtml(m.mssv)}</p>
            <div class="detail-info-grid">
                <div class="detail-info-item">
                    <span class="detail-label">Lớp</span>
                    <span class="detail-value">${escapeHtml(m.className || '—')}</span>
                </div>
                <div class="detail-info-item">
                    <span class="detail-label">Email</span>
                    <span class="detail-value">${escapeHtml(m.email || '—')}</span>
                </div>
                <div class="detail-info-item">
                    <span class="detail-label">Vai trò</span>
                    <span class="detail-value"><span class="badge badge-info">${m.roleId?.roleName ? escapeHtml(m.roleId.roleName) : 'Chưa gán'}</span></span>
                </div>
                <div class="detail-info-item">
                    <span class="detail-label">Trạng thái</span>
                    <span class="detail-value"><span class="badge ${m.status === 'Hoạt động' ? 'badge-success' : 'badge-secondary'}">${escapeHtml(m.status || 'N/A')}</span></span>
                </div>
                <div class="detail-info-item">
                    <span class="detail-label">Ngày tạo tài khoản</span>
                    <span class="detail-value">${m.createdAt ? new Date(m.createdAt).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'}</span>
                </div>
            </div>
        `;
        openModal('memberDetailModal');
    } catch (error) {
        showToast('Không thể tải thông tin: ' + error.message, 'error');
    }
    hideLoading();
}

// Upload avatar for viewed member (only owner)
async function uploadMemberAvatar(input) {
    const file = input.files[0];
    if (!file) return;
    const currentUser = getUser();
    if (!currentUser || currentUser.id !== viewingMemberId) {
        showToast('Chỉ chủ tài khoản mới có quyền đổi avatar', 'error');
        input.value = '';
        return;
    }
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
        await MemberAPI.update(viewingMemberId, { avatarPath: base64 });
        // Update local storage if it's the current user
        currentUser.avatarPath = base64;
        setUser(currentUser);
        // Update sidebar avatar
        const sidebarAvatar = document.querySelector('.user-avatar');
        if (sidebarAvatar) {
            sidebarAvatar.innerHTML = `<img src="${base64}" alt="Avatar" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
        }
        showToast('Đổi avatar thành công!', 'success');
        viewMemberDetail(viewingMemberId); // refresh detail
        loadMembers(); // refresh table
    } catch (error) {
        showToast('Lỗi đổi avatar: ' + error.message, 'error');
    }
    hideLoading();
    input.value = '';
}

// Init
initRoleRestrictions().then(() => {
    loadRoles();
    loadMembers();
});
