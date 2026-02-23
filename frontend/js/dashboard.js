// dashboard.js - Dashboard page logic

if (!requireAuth()) throw new Error('Not authenticated');

initLayout('dashboard');
initRoleRestrictions();

async function loadDashboard() {
    try {
        const [statsData, sessionsData, allAttendance, allMembersData] = await Promise.all([
            MemberAPI.getStats().catch(() => null),
            SessionAPI.getAll().catch(() => []),
            AttendanceAPI.getAll().catch(() => []),
            MemberAPI.getAll(1, 10000).catch(() => null)
        ]);

        // Thống kê thành viên
        if (statsData) {
            document.getElementById('totalMembers').textContent = statsData.total || 0;
            const active = statsData.detail?.find(s => s._id === 'Hoạt động');
            document.getElementById('activeMembers').textContent = active ? active.count : 0;
        }

        // Số buổi sinh hoạt & hoạt động
        const sessions = Array.isArray(sessionsData) ? sessionsData : [];
        const ACTIVITY_TAG = '{{activity}}';
        const sessionCount = sessions.filter(s => !(s.sessionName || '').includes(ACTIVITY_TAG)).length;
        const activityCount = sessions.filter(s => (s.sessionName || '').includes(ACTIVITY_TAG)).length;
        document.getElementById('totalSessions').textContent = sessionCount;
        document.getElementById('totalActivities').textContent = activityCount;

        // Thành viên mới nhất (trong vòng 3 ngày)
        const allMembersList = allMembersData?.members || [];
        const now = new Date();
        const threeDaysAgo = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000);
        const recentMembers = allMembersList
            .filter(m => m.createdAt && new Date(m.createdAt) >= threeDaysAgo)
            .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        const tbody = document.getElementById('recentMembersTable');

        if (recentMembers.length === 0) {
            tbody.innerHTML = `
                <tr><td colspan="5">
                    <div class="empty-state">
                        <div class="empty-icon">👥</div>
                        <h4>Không có thành viên mới</h4>
                        <p>Không có tài khoản nào được tạo trong 3 ngày qua</p>
                    </div>
                </td></tr>`;
        } else {
            tbody.innerHTML = recentMembers.map(m => {
                const created = new Date(m.createdAt);
                const diffMs = now - created;
                const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
                let timeAgo;
                if (diffHours < 1) {
                    const diffMins = Math.floor(diffMs / (1000 * 60));
                    timeAgo = diffMins <= 0 ? 'Vừa xong' : `${diffMins} phút trước`;
                } else if (diffHours < 24) {
                    timeAgo = `${diffHours} giờ trước`;
                } else {
                    const diffDays = Math.floor(diffHours / 24);
                    timeAgo = `${diffDays} ngày trước`;
                }
                const createdStr = created.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
                return `
                <tr>
                    <td><strong>${escapeHtml(m.mssv)}</strong></td>
                    <td>${escapeHtml(m.fullName)}</td>
                    <td>${escapeHtml(m.className || '—')}</td>
                    <td>
                        <span class="badge ${m.status === 'Hoạt động' ? 'badge-success' : 'badge-secondary'}">
                            ${escapeHtml(m.status || 'N/A')}
                        </span>
                    </td>
                    <td title="${createdStr}"><span style="color:var(--gray-500);font-size:0.9em;">${timeAgo}</span></td>
                </tr>
            `;
            }).join('');
        }

        // Biểu đồ thống kê thành viên hoạt động theo buổi sinh hoạt
        renderActivityChart(sessions, Array.isArray(allAttendance) ? allAttendance : [], allMembersData?.members || []);

    } catch (error) {
        console.error('Lỗi tải tổng quan:', error);
        showToast('Không thể tải dữ liệu tổng quan', 'error');
    }
}

function renderActivityChart(sessions, attendance, allMembers) {
    // Sort sessions by date
    const sorted = [...sessions].sort((a, b) => new Date(a.sessionDate) - new Date(b.sessionDate));

    const labels = sorted.map(s => {
        const rawName = (s.sessionName || '').replace('{{activity}}', '').trim();
        const d = new Date(s.sessionDate);
        return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) || rawName;
    });

    // Count present members per session
    const presentCounts = sorted.map(s => {
        return attendance.filter(a => {
            const sid = a.sessionId?._id || a.sessionId;
            return sid === s._id && a.status === 'Có mặt';
        }).length;
    });

    // Dynamic width: min 120px per data point, at least fill container
    const minPerPoint = 120;
    const cardBody = document.getElementById('chartCardBody');
    const containerWidth = cardBody.clientWidth - 48; // minus padding
    const calcWidth = Math.max(containerWidth, sorted.length * minPerPoint);
    const chartInner = document.getElementById('chartInner');
    const canvas = document.getElementById('memberActivityChart');

    // Always set explicit dimensions for scrollable chart
    chartInner.style.width = calcWidth + 'px';
    canvas.style.width = calcWidth + 'px';
    canvas.style.height = '380px';
    canvas.width = calcWidth;
    canvas.height = 380;

    const ctx = canvas.getContext('2d');
    new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Số người tham gia',
                    data: presentCounts,
                    borderColor: 'rgba(79, 70, 229, 1)',
                    backgroundColor: 'rgba(79, 70, 229, 0.1)',
                    borderWidth: 2.5,
                    pointBackgroundColor: 'rgba(79, 70, 229, 1)',
                    pointRadius: 5,
                    pointHoverRadius: 7,
                    fill: true,
                    tension: 0.3
                }
            ]
        },
        options: {
            responsive: false,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                },
                tooltip: {
                    callbacks: {
                        title: function(items) {
                            const idx = items[0].dataIndex;
                            const rawName = (sorted[idx]?.sessionName || '').replace('{{activity}}', '').trim();
                            return rawName || labels[idx];
                        },
                        label: function(item) {
                            return `${item.raw} người tham gia`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { stepSize: 1 },
                    title: { display: true, text: 'Số người tham gia' }
                },
                x: {
                    title: { display: true, text: 'Buổi sinh hoạt / Hoạt động' },
                    ticks: {
                        maxRotation: 45,
                        minRotation: 30
                    }
                }
            }
        }
    });

    // Scroll to the end (latest sessions)
    cardBody.scrollLeft = cardBody.scrollWidth;
}

loadDashboard();
