// sessions.js - Sessions & Activities page logic (shared)

if (!requireAuth()) throw new Error('Not authenticated');

const ACTIVITY_TAG = '{{activity}}';
const IS_ACTIVITY = window.PAGE_MODE === 'activity';
initLayout('sessions');

// Close dropdown when clicking outside
document.addEventListener('click', (e) => {
    document.querySelectorAll('.dropdown-title.open').forEach(d => {
        if (!d.contains(e.target)) d.classList.remove('open');
    });
});

// Mode-specific text
const T = IS_ACTIVITY ? {
    itemLabel: 'hoạt động',
    createTitle: 'Tạo hoạt động',
    editTitle: 'Chỉnh sửa hoạt động',
    createSuccess: 'Tạo hoạt động thành công!',
    updateSuccess: 'Cập nhật hoạt động thành công!',
    deleteConfirm: 'Xóa hoạt động này sẽ xóa cả dữ liệu điểm danh liên quan. Bạn có chắc?',
    deleteSuccess: 'Đã xóa hoạt động thành công!',
    emptyTitle: 'Chưa có hoạt động nào',
    emptyHint: 'Hãy tạo hoạt động đầu tiên',
    noMatch: 'Không tìm thấy hoạt động phù hợp',
    nameRequired: 'Vui lòng nhập tên hoạt động',
    detailTitle: 'Chi tiết hoạt động',
    detailError: 'Không thể tải thông tin hoạt động: ',
    emptyIcon: '🎯'
} : {
    itemLabel: 'buổi sinh hoạt',
    createTitle: 'Tạo buổi sinh hoạt',
    editTitle: 'Chỉnh sửa buổi sinh hoạt',
    createSuccess: 'Tạo buổi sinh hoạt thành công!',
    updateSuccess: 'Cập nhật buổi sinh hoạt thành công!',
    deleteConfirm: 'Xóa buổi sinh hoạt này sẽ xóa cả dữ liệu điểm danh liên quan. Bạn có chắc?',
    deleteSuccess: 'Đã xóa buổi sinh hoạt thành công!',
    emptyTitle: 'Chưa có buổi sinh hoạt nào',
    emptyHint: 'Hãy tạo buổi sinh hoạt đầu tiên',
    noMatch: 'Không tìm thấy buổi sinh hoạt phù hợp',
    nameRequired: 'Vui lòng nhập tên buổi sinh hoạt',
    detailTitle: 'Chi tiết buổi sinh hoạt',
    detailError: 'Không thể tải thông tin buổi sinh hoạt: ',
    emptyIcon: '📅'
};

// Strip activity tag from name for display
function displayName(name) {
    return (name || '').replace(ACTIVITY_TAG, '').trim();
}

let allMembers = [];
let allRoleSessions = [];
let attendanceSessionId = null;
let attendanceRecords = {};
let allSessionsData = [];
let sessionAttendancePresent = {};
let sessionAttendanceAbsent = {};

// Load dependencies
async function loadDependencies() {
    try {
        const [membersData, roleSessions] = await Promise.all([
            MemberAPI.getAll(1, 1000),
            RoleSessionAPI.getAll()
        ]);
        allMembers = membersData?.members || [];
        allRoleSessions = Array.isArray(roleSessions) ? roleSessions : [];
    } catch (e) {
        console.error('Load dependencies error:', e);
    }
}

function getMemberOptions() {
    return allMembers.map(m => `<option value="${m._id}">${escapeHtml(m.fullName)} (${escapeHtml(m.mssv)})</option>`).join('');
}

function getRoleSessionOptions() {
    return allRoleSessions.map(r => `<option value="${r._id}">${escapeHtml(r.roleSessionName)}</option>`).join('');
}

let instructorCount = 0;

function addInstructorRow(memberId = '', roleSessionId = '') {
    instructorCount++;
    const container = document.getElementById('instructorsContainer');
    const row = document.createElement('div');
    row.className = 'instructor-row';
    row.id = `instructor-${instructorCount}`;
    row.innerHTML = `
        <div class="form-group">
            <select class="instructor-member">
                <option value="">-- Chọn thành viên --</option>
                ${getMemberOptions()}
            </select>
        </div>
        <div class="form-group">
            <select class="instructor-role-session">
                <option value="">-- Vai trò --</option>
                ${getRoleSessionOptions()}
            </select>
        </div>
        <button type="button" class="btn btn-danger btn-sm" onclick="document.getElementById('instructor-${instructorCount}').remove()">✕</button>
    `;
    container.appendChild(row);

    if (memberId) row.querySelector('.instructor-member').value = memberId;
    if (roleSessionId) row.querySelector('.instructor-role-session').value = roleSessionId;
}

// Load sessions with attendance count
async function loadSessions() {
    const tbody = document.getElementById('sessionsTable');
    tbody.innerHTML = '<tr><td colspan="8"><div class="loading-spinner"><div class="spinner"></div></div></td></tr>';

    try {
        const [sessions, allAttendance] = await Promise.all([
            SessionAPI.getAll(),
            AttendanceAPI.getAll()
        ]);
        const allSessions = Array.isArray(sessions) ? sessions : [];
        // Filter by mode: activities have the tag, sessions don't
        allSessionsData = allSessions.filter(s =>
            IS_ACTIVITY ? (s.sessionName || '').includes(ACTIVITY_TAG) : !(s.sessionName || '').includes(ACTIVITY_TAG)
        );
        const attList = Array.isArray(allAttendance) ? allAttendance : [];

        // Count attendance per session
        sessionAttendancePresent = {};
        sessionAttendanceAbsent = {};
        attList.forEach(a => {
            const sid = a.sessionId?._id || a.sessionId;
            if (a.status === 'Có mặt') {
                sessionAttendancePresent[sid] = (sessionAttendancePresent[sid] || 0) + 1;
            } else if (a.status === 'Vắng' || a.status === 'Có phép') {
                sessionAttendanceAbsent[sid] = (sessionAttendanceAbsent[sid] || 0) + 1;
            }
        });

        renderSessions();
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:var(--danger);">Lỗi: ${error.message}</td></tr>`;
    }
}

function getFilteredSessions() {
    const keyword = document.getElementById('sessionSearchInput').value.trim().toLowerCase();
    const dateFrom = document.getElementById('sessionDateFrom').value;
    const dateTo = document.getElementById('sessionDateTo').value;

    let list = [...allSessionsData];

    if (keyword) {
        list = list.filter(s => displayName(s.sessionName).toLowerCase().includes(keyword));
    }
    if (dateFrom) {
        list = list.filter(s => {
            if (!s.sessionDate) return false;
            return s.sessionDate.substring(0, 10) >= dateFrom;
        });
    }
    if (dateTo) {
        list = list.filter(s => {
            if (!s.sessionDate) return false;
            return s.sessionDate.substring(0, 10) <= dateTo;
        });
    }

    // Sort by date descending (newest first)
    list.sort((a, b) => new Date(b.sessionDate || 0) - new Date(a.sessionDate || 0));

    return list;
}

function renderSessions() {
    const tbody = document.getElementById('sessionsTable');
    const list = getFilteredSessions();

    if (list.length === 0) {
        const hasFilter = document.getElementById('sessionSearchInput').value.trim() ||
            document.getElementById('sessionDateFrom').value ||
            document.getElementById('sessionDateTo').value;
        tbody.innerHTML = `
            <tr><td colspan="8">
                <div class="empty-state">
                    <div class="empty-icon">${T.emptyIcon}</div>
                    <h4>${hasFilter ? T.noMatch : T.emptyTitle}</h4>
                    <p>${hasFilter ? 'Thử thay đổi bộ lọc' : T.emptyHint}</p>
                </div>
            </td></tr>`;
        return;
    }

    const _admin = isAdmin();
    const _userId = getUser()?.id;
    tbody.innerHTML = list.map(s => {
        const instructorNames = (s.instructors || []).map(i => {
            const name = i.memberId?.fullName || 'N/A';
            const role = i.roleSessionId?.roleSessionName || '';
            return role ? `${escapeHtml(name)} (${escapeHtml(role)})` : escapeHtml(name);
        }).join(', ') || '—';

        const present = sessionAttendancePresent[s._id] || 0;
        const absent = sessionAttendanceAbsent[s._id] || 0;

        const isMySession = (s.instructors || []).some(i => (i.memberId?._id || i.memberId) === _userId);
        let actionsHtml = '';
        if (_admin) {
            actionsHtml = `
                <button class="btn btn-stats btn-sm" onclick="event.stopPropagation(); openSessionStats('${s._id}', '${escapeHtml(displayName(s.sessionName))}')">📊 Thống kê</button>
                <button class="btn btn-success btn-sm" onclick="event.stopPropagation(); openAttendance('${s._id}', '${escapeHtml(displayName(s.sessionName))}')">✅ Điểm danh</button>
                <button class="btn btn-warning btn-sm" onclick="event.stopPropagation(); editSession('${s._id}')">📝 Sửa</button>
                <button class="btn btn-danger btn-sm" onclick="event.stopPropagation(); deleteSession('${s._id}')">🗑️ Xóa</button>
            `;
        } else if (isMySession) {
            actionsHtml = `
                <button class="btn btn-stats btn-sm" onclick="event.stopPropagation(); openSessionStats('${s._id}', '${escapeHtml(displayName(s.sessionName))}')">📊 Thống kê</button>
                <button class="btn btn-success btn-sm" onclick="event.stopPropagation(); openAttendance('${s._id}', '${escapeHtml(displayName(s.sessionName))}')">✅ Điểm danh</button>
                <button class="btn btn-warning btn-sm" onclick="event.stopPropagation(); editSession('${s._id}')">✏️ Sửa</button>
            `;
        }

        // Hiển thị cột thao tác nếu là admin hoặc phụ trách
        const showActions = _admin || isMySession;
        return `
            <tr style="cursor:pointer" onclick="viewSessionDetail('${s._id}')">
                <td><strong>${escapeHtml(displayName(s.sessionName))}</strong></td>
                <td>${formatDate(s.sessionDate)}</td>
                <td>${escapeHtml(s.location || '—')}</td>
                <td>${s.maxParticipants || 50}</td>
                <td><span class="badge badge-info">${present} người</span></td>
                <td><span class="badge badge-danger">${absent} người</span></td>
                <td>${instructorNames}</td>
                ${showActions ? `<td>
                    <div class="table-actions">
                        ${actionsHtml}
                    </div>
                </td>` : '<td></td>'}
            </tr>
        `;
    }).join('');
}

function clearDateFilter() {
    document.getElementById('sessionDateFrom').value = '';
    document.getElementById('sessionDateTo').value = '';
    renderSessions();
}

// Search & date filter events
document.getElementById('sessionSearchInput').addEventListener('input', debounce(() => renderSessions(), 400));
document.getElementById('sessionDateFrom').addEventListener('change', () => renderSessions());
document.getElementById('sessionDateTo').addEventListener('change', () => renderSessions());

// ---- ATTENDANCE ----
async function openAttendance(sessionId, sessionName) {
    attendanceSessionId = sessionId;
    document.getElementById('attendanceModalTitle').textContent = `Điểm danh — ${sessionName}`;
    document.getElementById('attendanceSearch').value = '';

    showLoading();
    try {
        // Load existing attendance for this session
        const records = await AttendanceAPI.getBySession(sessionId);
        attendanceRecords = {};
        (Array.isArray(records) ? records : []).forEach(r => {
            const mid = r.memberId?._id || r.memberId;
            attendanceRecords[mid] = r;
        });

        // Kiểm tra quyền phụ trách
        const session = await SessionAPI.getById(sessionId);
        const _admin = isAdmin();
        const _userId = getUser()?.id;
        const isMySession = (session.instructors || []).some(i => (i.memberId?._id || i.memberId) === _userId);
        const saveBtn = document.getElementById('saveAttendanceBtn');
        if (_admin || isMySession) {
            saveBtn.style.display = '';
        } else {
            saveBtn.style.display = 'none';
        }

        renderAttendanceList(allMembers);
        openModal('attendanceModal');
    } catch (error) {
        showToast('Lỗi tải điểm danh: ' + error.message, 'error');
    }
    hideLoading();
}

function renderAttendanceList(members) {
    const tbody = document.getElementById('attendanceTableBody');
    if (members.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--gray-400); padding:30px;">Không tìm thấy thành viên</td></tr>';
        updateAttendanceSummary();
        return;
    }

    tbody.innerHTML = members.map(m => {
        const record = attendanceRecords[m._id];
        const status = record?.status || '';
        const note = record?.note || '';
        const isPresent = status === 'Có mặt';
        const isAbsent = status === 'Vắng' || status === 'Có phép';

        return `
            <tr data-member-id="${m._id}">
                <td><strong>${escapeHtml(m.mssv)}</strong></td>
                <td>${escapeHtml(m.fullName)}</td>
                <td>${escapeHtml(m.className || '—')}</td>
                <td class="att-col">
                    <label class="att-checkbox present">
                        <input type="radio" name="att-${m._id}" value="Có mặt" ${isPresent ? 'checked' : ''} onchange="updateAttendanceSummary()">
                        <span class="att-check-mark">✓</span>
                    </label>
                </td>
                <td class="att-col">
                    <label class="att-checkbox absent">
                        <input type="radio" name="att-${m._id}" value="Vắng" ${isAbsent ? 'checked' : ''} onchange="updateAttendanceSummary()">
                        <span class="att-check-mark">✕</span>
                    </label>
                </td>
                <td>
                    <input type="text" class="att-note" data-member="${m._id}" placeholder="Ghi chú..." value="${escapeHtml(note)}">
                </td>
            </tr>
        `;
    }).join('');

    updateAttendanceSummary();
}

function updateAttendanceSummary() {
    const presentCount = document.querySelectorAll('#attendanceTableBody input[type="radio"][value="Có mặt"]:checked').length;
    const absentCount = document.querySelectorAll('#attendanceTableBody input[type="radio"][value="Vắng"]:checked').length;
    const total = allMembers.length;
    const unmarked = total - presentCount - absentCount;

    document.getElementById('attendanceSummary').innerHTML = `
        <span class="att-stat present">✓ Có mặt: <strong>${presentCount}</strong></span>
        <span class="att-stat absent">✕ Vắng: <strong>${absentCount}</strong></span>
        <span class="att-stat unmarked">○ Chưa điểm danh: <strong>${unmarked}</strong></span>
        <span class="att-stat total">Tổng: <strong>${total}</strong></span>
    `;
}

function bulkAttendance(value) {
    const rows = document.querySelectorAll('#attendanceTableBody tr[data-member-id]');
    rows.forEach(row => {
        const radios = row.querySelectorAll('input[type="radio"]');
        if (value) {
            radios.forEach(r => { r.checked = (r.value === value); });
        } else {
            radios.forEach(r => { r.checked = false; });
        }
    });
    updateAttendanceSummary();
}

function filterAttendanceList() {
    const keyword = document.getElementById('attendanceSearch').value.trim().toLowerCase();
    if (!keyword) {
        renderAttendanceList(allMembers);
        return;
    }
    // Save current state before re-render
    saveAttendanceState();
    const filtered = allMembers.filter(m =>
        m.mssv.toLowerCase().includes(keyword) ||
        m.fullName.toLowerCase().includes(keyword)
    );
    renderAttendanceList(filtered);
}

function saveAttendanceState() {
    // Save current radio + note state into attendanceRecords
    document.querySelectorAll('#attendanceTableBody tr[data-member-id]').forEach(row => {
        const mid = row.getAttribute('data-member-id');
        const selected = row.querySelector('input[type="radio"]:checked');
        const note = row.querySelector('.att-note')?.value || '';
        if (selected) {
            if (!attendanceRecords[mid]) attendanceRecords[mid] = {};
            attendanceRecords[mid].status = selected.value;
            attendanceRecords[mid].note = note;
        } else if (note) {
            if (!attendanceRecords[mid]) attendanceRecords[mid] = {};
            attendanceRecords[mid].note = note;
        }
    });
}

async function saveAttendance() {
    saveAttendanceState();

    const btn = document.getElementById('saveAttendanceBtn');
    btn.disabled = true;
    btn.textContent = 'Đang lưu...';

    try {
        // Collect all attendance data
        const promises = [];
        for (const member of allMembers) {
            const record = attendanceRecords[member._id];
            if (!record?.status) continue;

            const data = {
                sessionId: attendanceSessionId,
                memberId: member._id,
                status: record.status,
                note: record.note || ''
            };

            if (record._id) {
                // Update existing
                promises.push(AttendanceAPI.update(record._id, data));
            } else {
                // Create new
                promises.push(AttendanceAPI.mark(data));
            }
        }

        await Promise.all(promises);
        showToast('Lưu điểm danh thành công!', 'success');
        closeModal('attendanceModal');
        loadSessions(); // Refresh count
    } catch (error) {
        showToast('Lỗi lưu điểm danh: ' + error.message, 'error');
    }

    btn.disabled = false;
    btn.textContent = '💾 Lưu điểm danh';
}

// Open Add modal
function openAddSessionModal() {
    document.getElementById('sessionModalTitle').textContent = T.createTitle;
    document.getElementById('sessionForm').reset();
    document.getElementById('sessionId').value = '';
    document.getElementById('instructorsContainer').innerHTML = '';
    instructorCount = 0;
    hideAlert('sessionFormAlert');
    openModal('sessionModal');
}

// Edit session
async function editSession(id) {
    showLoading();
    try {
        const session = await SessionAPI.getById(id);
        document.getElementById('sessionModalTitle').textContent = T.editTitle;
        document.getElementById('sessionId').value = session._id;
        document.getElementById('sessionName').value = displayName(session.sessionName);
        document.getElementById('sessionDate').value = toInputDate(session.sessionDate);
        document.getElementById('sessionLocation').value = session.location || '';
        document.getElementById('sessionMaxParticipants').value = session.maxParticipants || 50;

        // Load instructors
        document.getElementById('instructorsContainer').innerHTML = '';
        instructorCount = 0;
        (session.instructors || []).forEach(i => {
            const mId = i.memberId?._id || i.memberId || '';
            const rId = i.roleSessionId?._id || i.roleSessionId || '';
            addInstructorRow(mId, rId);
        });

        hideAlert('sessionFormAlert');
        openModal('sessionModal');
    } catch (error) {
        showToast('Không thể tải thông tin: ' + error.message, 'error');
    }
    hideLoading();
}

// Save session
async function saveSession() {
    hideAlert('sessionFormAlert');
    const id = document.getElementById('sessionId').value;
    const sessionName = document.getElementById('sessionName').value.trim();
    const sessionDate = document.getElementById('sessionDate').value;
    const location = document.getElementById('sessionLocation').value.trim();
    const maxParticipants = parseInt(document.getElementById('sessionMaxParticipants').value) || 50;

    if (!sessionName) {
        showAlert('sessionFormAlert', T.nameRequired);
        return;
    }

    // Collect instructors
    const instructors = [];
    document.querySelectorAll('.instructor-row').forEach(row => {
        const memberId = row.querySelector('.instructor-member').value;
        const roleSessionId = row.querySelector('.instructor-role-session').value;
        if (memberId) {
            const instructor = { memberId };
            if (roleSessionId) instructor.roleSessionId = roleSessionId;
            instructors.push(instructor);
        }
    });

    // In activity mode, append the tag to the name for storage
    const storedName = IS_ACTIVITY ? sessionName + ' ' + ACTIVITY_TAG : sessionName;
    const data = { sessionName: storedName, location, maxParticipants, instructors };
    if (sessionDate) data.sessionDate = sessionDate;

    const btn = document.getElementById('saveSessionBtn');
    btn.disabled = true;
    btn.textContent = 'Đang lưu...';

    try {
        if (id) {
            await SessionAPI.update(id, data);
            showToast(T.updateSuccess, 'success');
        } else {
            await SessionAPI.create(data);
            showToast(T.createSuccess, 'success');
        }
        closeModal('sessionModal');
        loadSessions();
    } catch (error) {
        showAlert('sessionFormAlert', error.message);
    }

    btn.disabled = false;
    btn.textContent = 'Lưu';
}

// Delete session
async function deleteSession(id) {
    const confirmed = await showConfirm(T.deleteConfirm);
    if (!confirmed) return;

    showLoading();
    try {
        await SessionAPI.delete(id);
        showToast(T.deleteSuccess, 'success');
        loadSessions();
    } catch (error) {
        showToast('Lỗi: ' + error.message, 'error');
    }
    hideLoading();
}

// Init
let sessionSortAsc = true;
let sessionAttendeesList = []; // [{member, sessionRole, status, note}]

async function viewSessionDetail(sessionId) {
    showLoading();
    try {
        const [session, records] = await Promise.all([
            SessionAPI.getById(sessionId),
            AttendanceAPI.getBySession(sessionId)
        ]);
        const attArr = Array.isArray(records) ? records : [];

        // Build instructor map: memberId -> roleSessionName
        const instructorRoleMap = {};
        (session.instructors || []).forEach(i => {
            const mid = i.memberId?._id || i.memberId;
            const roleName = i.roleSessionId?.roleSessionName || 'Người phụ trách';
            if (mid) instructorRoleMap[mid] = roleName;
        });

        // Build attendee list with session role
        sessionAttendeesList = attArr
            .filter(r => r.status === 'Có mặt')
            .map(r => {
                const mid = r.memberId?._id || r.memberId;
                const member = allMembers.find(m => m._id === mid);
                if (!member) return null;
                const sessionRole = instructorRoleMap[member._id] || 'Thành viên';
                return { member, sessionRole, status: r.status, note: r.note || '' };
            })
            .filter(Boolean);

        // Session info
        const instructorNames = (session.instructors || []).map(i => {
            const name = i.memberId?.fullName || 'N/A';
            const role = i.roleSessionId?.roleSessionName || '';
            return role ? `${escapeHtml(name)} (${escapeHtml(role)})` : escapeHtml(name);
        }).join(', ') || '—';

        document.getElementById('sessionDetailTitle').textContent = displayName(session.sessionName);
        document.getElementById('sessionDetailInfo').innerHTML = `
            <div class="detail-info-grid">
                <div class="detail-info-item"><span class="detail-label">Ngày</span><span class="detail-value">${formatDate(session.sessionDate)}</span></div>
                <div class="detail-info-item"><span class="detail-label">Địa điểm</span><span class="detail-value">${escapeHtml(session.location || '—')}</span></div>
                <div class="detail-info-item"><span class="detail-label">Người phụ trách</span><span class="detail-value">${instructorNames}</span></div>
                <div class="detail-info-item"><span class="detail-label">Tham gia</span><span class="detail-value"><span class="badge badge-info">${sessionAttendeesList.length} người</span></span></div>
            </div>
        `;

        // Populate role filter with session roles
        const roleSet = new Set();
        sessionAttendeesList.forEach(a => roleSet.add(a.sessionRole));
        const roleFilter = document.getElementById('sessionRoleFilter');
        roleFilter.innerHTML = '<option value="">Tất cả vai trò</option>';
        [...roleSet].sort().forEach(r => {
            roleFilter.innerHTML += `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`;
        });

        sessionSortAsc = true;
        document.getElementById('sessionSortBtn').textContent = 'Tên A→Z';
        renderSessionAttendees();
        openModal('sessionDetailModal');
    } catch (error) {
        showToast(T.detailError + error.message, 'error');
    }
    hideLoading();
}

function renderSessionAttendees() {
    const roleFilter = document.getElementById('sessionRoleFilter').value;
    let list = [...sessionAttendeesList];

    // Filter by session role
    if (roleFilter) {
        list = list.filter(a => a.sessionRole === roleFilter);
    }

    // Sort by Vietnamese name (last word of fullName)
    list.sort((a, b) => {
        const nameA = a.member.fullName || '';
        const nameB = b.member.fullName || '';
        const lastA = nameA.split(' ').pop();
        const lastB = nameB.split(' ').pop();
        const cmp = lastA.localeCompare(lastB, 'vi');
        return sessionSortAsc ? cmp : -cmp;
    });

    const tbody = document.getElementById('sessionAttendeesBody');
    document.getElementById('sessionAttendeeCount').textContent = `${list.length} thành viên`;

    if (list.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--text-secondary);padding:24px;">Không có thành viên tham gia</td></tr>';
        return;
    }

    tbody.innerHTML = list.map(a => {
        const m = a.member;
        const avatarHtml = m.avatarPath
            ? `<img src="${m.avatarPath}" alt="" class="member-avatar-img">`
            : `<span class="member-avatar-initials">${(m.fullName || 'U').split(' ').map(w => w[0]).join('').substring(0,2).toUpperCase()}</span>`;
        const roleBadgeClass = a.sessionRole === 'Thành viên' ? 'badge-secondary' : 'badge-warning';
        return `<tr>
            <td><div class="member-avatar-sm">${avatarHtml}</div></td>
            <td><strong>${escapeHtml(m.mssv)}</strong></td>
            <td>${escapeHtml(m.fullName)}</td>
            <td>${escapeHtml(m.className || '—')}</td>
            <td><span class="badge ${roleBadgeClass}">${escapeHtml(a.sessionRole)}</span></td>
            <td><span class="badge badge-success">Có mặt</span></td>
        </tr>`;
    }).join('');
}

function toggleSessionSort() {
    sessionSortAsc = !sessionSortAsc;
    document.getElementById('sessionSortBtn').textContent = sessionSortAsc ? 'Tên A→Z' : 'Tên Z→A';
    renderSessionAttendees();
}

initRoleRestrictions().then(() => loadDependencies()).then(() => loadSessions());

// =============================================
// SESSION STATISTICS
// =============================================
let statsChart = null;

async function openSessionStats(sessionId, sessionName) {
    document.getElementById('statsModalTitle').textContent = `📊 Thống kê — ${sessionName}`;
    document.getElementById('statsContent').innerHTML = '<div class="loading-spinner"><div class="spinner"></div></div>';
    openModal('sessionStatsModal');

    try {
        const records = await AttendanceAPI.getBySession(sessionId);
        const rawList = Array.isArray(records) ? records : [];

        // Lọc bỏ các record của thành viên đã bị xóa (memberId = null hoặc không có fullName/mssv)
        const list = rawList.filter(r => {
            const m = r.memberId;
            if (!m) return false;                          // memberId null/undefined
            if (typeof m === 'string') return true;        // chưa populate, coi như hợp lệ
            return !!(m.fullName || m.mssv);               // populate rồi nhưng rỗng → đã xóa
        });

        const present = list.filter(r => r.status === 'Có mặt');
        const absent  = list.filter(r => r.status === 'Vắng' || r.status === 'Có phép');
        const total   = present.length + absent.length;

        const pct = n => total > 0 ? Math.round(n / total * 100) : 0;

        document.getElementById('statsContent').innerHTML = `
            <div class="stats-summary-row">
                <div class="stats-kpi present-kpi">
                    <div class="kpi-num">${present.length}</div>
                    <div class="kpi-label">✅ Có mặt</div>
                    <div class="kpi-pct">${pct(present.length)}%</div>
                </div>
                <div class="stats-kpi absent-kpi">
                    <div class="kpi-num">${absent.length}</div>
                    <div class="kpi-label">❌ Vắng</div>
                    <div class="kpi-pct">${pct(absent.length)}%</div>
                </div>
                <div class="stats-kpi total-kpi">
                    <div class="kpi-num">${total}</div>
                    <div class="kpi-label">👥 Tổng điểm danh</div>
                    <div class="kpi-pct">&nbsp;</div>
                </div>
            </div>

            <div class="stats-chart-row">
                <div class="stats-donut-wrap">
                    <canvas id="statsDonut" width="200" height="200"></canvas>
                </div>
                <div class="stats-bar-wrap">
                    <canvas id="statsBar" width="320" height="200"></canvas>
                </div>
            </div>

            <div class="stats-member-list">
                <div class="stats-list-header">
                    <h4>Danh sách điểm danh</h4>
                    <div class="stats-list-tabs">
                        <button class="slist-tab active" onclick="filterStatsList('all', this)">Tất cả (${total})</button>
                        <button class="slist-tab" onclick="filterStatsList('present', this)">Có mặt (${present.length})</button>
                        <button class="slist-tab" onclick="filterStatsList('absent', this)">Vắng (${absent.length})</button>
                    </div>
                </div>
                <div class="stats-member-grid" id="statsMemberGrid">
                    ${renderStatsMemberList([...present, ...absent])}
                </div>
            </div>
        `;

        // Draw donut chart
        if (statsChart) { statsChart.destroy(); statsChart = null; }
        const donutCtx = document.getElementById('statsDonut').getContext('2d');
        statsChart = new Chart(donutCtx, {
            type: 'doughnut',
            data: {
                labels: ['Có mặt', 'Vắng'],
                datasets: [{
                    data: [present.length, absent.length],
                    backgroundColor: ['#22c55e', '#ef4444'],
                    borderColor: ['#16a34a', '#dc2626'],
                    borderWidth: 2,
                    hoverOffset: 6
                }]
            },
            options: {
                cutout: '68%',
                plugins: {
                    legend: { position: 'bottom', labels: { font: { size: 13 }, padding: 16 } },
                    tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.parsed} người (${pct(ctx.parsed)}%)` } }
                },
                animation: { animateRotate: true, duration: 700 }
            }
        });

        // Draw bar chart by note/status breakdown
        const barCtx = document.getElementById('statsBar').getContext('2d');
        new Chart(barCtx, {
            type: 'bar',
            data: {
                labels: ['Có mặt', 'Vắng', 'Có phép'],
                datasets: [{
                    label: 'Số người',
                    data: [
                        list.filter(r => r.status === 'Có mặt').length,
                        list.filter(r => r.status === 'Vắng').length,
                        list.filter(r => r.status === 'Có phép').length
                    ],
                    backgroundColor: ['rgba(34,197,94,0.8)', 'rgba(239,68,68,0.8)', 'rgba(251,191,36,0.8)'],
                    borderColor:     ['#16a34a', '#dc2626', '#d97706'],
                    borderWidth: 2,
                    borderRadius: 8
                }]
            },
            options: {
                responsive: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { stepSize: 1 }, grid: { color: 'rgba(0,0,0,0.05)' } },
                    x: { grid: { display: false } }
                },
                animation: { duration: 700 }
            }
        });

        // Store full list for filter
        document.getElementById('statsMemberGrid').dataset.present = JSON.stringify(present);
        document.getElementById('statsMemberGrid').dataset.absent  = JSON.stringify(absent);

    } catch (err) {
        document.getElementById('statsContent').innerHTML = `<p style="color:var(--danger);padding:24px">Lỗi: ${err.message}</p>`;
    }
}

function renderStatsMemberList(records) {
    if (!records.length) return '<p style="color:var(--gray-400);text-align:center;padding:24px">Chưa có dữ liệu</p>';
    return records.map(r => {
        const m = r.memberId;
        // Bỏ qua record không có thành viên hợp lệ
        if (!m || (typeof m === 'object' && !m.fullName && !m.mssv)) return '';
        const name  = (typeof m === 'object') ? (m.fullName || m.mssv || '—') : '—';
        const mssv  = (typeof m === 'object') ? (m.mssv || '') : (typeof m === 'string' ? m : '');
        const isPresent = r.status === 'Có mặt';
        const isCo  = r.status === 'Có phép';
        const statusClass = isPresent ? 'badge badge-success' : isCo ? 'badge badge-warning' : 'badge badge-danger';
        const statusText  = isPresent ? '✅ Có mặt' : isCo ? '📝 Có phép' : '❌ Vắng';
        return `
        <div class="stats-member-card" data-status="${isPresent ? 'present' : 'absent'}">
            <div class="smc-avatar">${(name[0]||'?').toUpperCase()}</div>
            <div class="smc-info">
                <div class="smc-name">${escapeHtml(name)}</div>
                <div class="smc-mssv">${escapeHtml(mssv)}</div>
            </div>
            <span class="${statusClass}">${statusText}</span>
        </div>`;
    }).filter(Boolean).join('');
}

function filterStatsList(type, btn) {
    document.querySelectorAll('.slist-tab').forEach(t => t.classList.remove('active'));
    btn.classList.add('active');
    const grid = document.getElementById('statsMemberGrid');
    const present = JSON.parse(grid.dataset.present || '[]');
    const absent  = JSON.parse(grid.dataset.absent  || '[]');
    const list = type === 'present' ? present : type === 'absent' ? absent : [...present, ...absent];
    // Preserve dataset
    const p = grid.dataset.present;
    const a = grid.dataset.absent;
    grid.innerHTML = renderStatsMemberList(list);
    grid.dataset.present = p;
    grid.dataset.absent  = a;
}
