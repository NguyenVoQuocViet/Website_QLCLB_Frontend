// ============================================
// API Service Layer - Kết nối Frontend với Backend
// ============================================

const API_BASE_URL = 'https://website-qlclb.onrender.com/api';

// ---- Token Management ----
function getAccessToken() {
    return localStorage.getItem('accessToken');
}

function getRefreshToken() {
    return localStorage.getItem('refreshToken');
}

function setTokens(accessToken, refreshToken) {
    localStorage.setItem('accessToken', accessToken);
    if (refreshToken) localStorage.setItem('refreshToken', refreshToken);
}

function clearTokens() {
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
}

function getUser() {
    const user = localStorage.getItem('user');
    return user ? JSON.parse(user) : null;
}

function setUser(user) {
    localStorage.setItem('user', JSON.stringify(user));
}

// ---- Core Fetch Wrapper ----
async function apiRequest(endpoint, options = {}) {
    const url = `${API_BASE_URL}${endpoint}`;
    const token = getAccessToken();

    const defaultHeaders = {
        'Content-Type': 'application/json',
    };

    if (token) {
        defaultHeaders['Authorization'] = `Bearer ${token}`;
    }

    const config = {
        ...options,
        headers: {
            ...defaultHeaders,
            ...options.headers,
        },
    };

    try {
        let response = await fetch(url, config);

        // Nếu token hết hạn, thử refresh
        if (response.status === 403 || response.status === 401) {
            const refreshed = await tryRefreshToken();
            if (refreshed) {
                config.headers['Authorization'] = `Bearer ${getAccessToken()}`;
                response = await fetch(url, config);
            } else {
                clearTokens();
                window.location.href = 'index.html';
                return null;
            }
        }

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'Có lỗi xảy ra');
        }

        return data;
    } catch (error) {
        console.error(`API Error [${endpoint}]:`, error.message);
        throw error;
    }
}

async function tryRefreshToken() {
    const refreshToken = getRefreshToken();
    if (!refreshToken) return false;

    try {
        const response = await fetch(`${API_BASE_URL}/auth/refresh-token`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: refreshToken }),
        });

        if (!response.ok) return false;

        const data = await response.json();
        setTokens(data.accessToken, null);
        return true;
    } catch {
        return false;
    }
}

// ---- Auth API ----
const AuthAPI = {
    async login(mssv, password) {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ mssv, password }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        setTokens(data.accessToken, data.refreshToken);
        setUser(data.member);
        // Fetch full member data (including avatarPath, roleName)
        try {
            const full = await apiRequest(`/members/${data.member.id}`);
            if (full) {
                const user = { ...data.member };
                if (full.avatarPath) user.avatarPath = full.avatarPath;
                if (full.roleId?.roleName) user.roleName = full.roleId.roleName;
                if (full.className) user.className = full.className;
                if (full.email) user.email = full.email;
                if (full.status) user.status = full.status;
                setUser(user);
            }
        } catch (e) { /* ignore */ }
        return data;
    },

    logout() {
        clearTokens();
        window.location.href = 'index.html';
    }
};

// ---- Members API ----
const MemberAPI = {
    getAll(page = 1, limit = 10, keyword = '') {
        return apiRequest(`/members?page=${page}&limit=${limit}&keyword=${encodeURIComponent(keyword)}`);
    },
    getById(id) {
        return apiRequest(`/members/${id}`);
    },
    create(memberData) {
        return apiRequest('/members', {
            method: 'POST',
            body: JSON.stringify(memberData),
        });
    },
    update(id, memberData) {
        return apiRequest(`/members/${id}`, {
            method: 'PUT',
            body: JSON.stringify(memberData),
        });
    },
    delete(id) {
        return apiRequest(`/members/${id}`, { method: 'DELETE' });
    },
    deleteAll() {
        return apiRequest('/members', { method: 'DELETE' });
    },
    getStats() {
        return apiRequest('/members/stats');
    }
};

// ---- Sessions API ----
const SessionAPI = {
    getAll() {
        return apiRequest('/sessions');
    },
    getById(id) {
        return apiRequest(`/sessions/${id}`);
    },
    create(sessionData) {
        return apiRequest('/sessions', {
            method: 'POST',
            body: JSON.stringify(sessionData),
        });
    },
    update(id, sessionData) {
        return apiRequest(`/sessions/${id}`, {
            method: 'PUT',
            body: JSON.stringify(sessionData),
        });
    },
    delete(id) {
        return apiRequest(`/sessions/${id}`, { method: 'DELETE' });
    }
};

// ---- Attendance API ----
const AttendanceAPI = {
    getAll() {
        return apiRequest('/attendance');
    },
    getById(id) {
        return apiRequest(`/attendance/${id}`);
    },
    getBySession(sessionId) {
        return apiRequest(`/attendance/session/${sessionId}`);
    },
    mark(attendanceData) {
        return apiRequest('/attendance', {
            method: 'POST',
            body: JSON.stringify(attendanceData),
        });
    },
    update(id, attendanceData) {
        return apiRequest(`/attendance/${id}`, {
            method: 'PUT',
            body: JSON.stringify(attendanceData),
        });
    },
    delete(id) {
        return apiRequest(`/attendance/${id}`, { method: 'DELETE' });
    }
};

// ---- Roles API ----
const RoleAPI = {
    getAll() {
        return apiRequest('/roles');
    },
    getById(id) {
        return apiRequest(`/roles/${id}`);
    },
    create(roleData) {
        return apiRequest('/roles', {
            method: 'POST',
            body: JSON.stringify(roleData),
        });
    },
    update(id, roleData) {
        return apiRequest(`/roles/${id}`, {
            method: 'PUT',
            body: JSON.stringify(roleData),
        });
    },
    delete(id) {
        return apiRequest(`/roles/${id}`, { method: 'DELETE' });
    }
};

// ---- Role Sessions API ----
const RoleSessionAPI = {
    getAll() {
        return apiRequest('/role-sessions');
    },
    getById(id) {
        return apiRequest(`/role-sessions/${id}`);
    },
    create(data) {
        return apiRequest('/role-sessions', {
            method: 'POST',
            body: JSON.stringify(data),
        });
    },
    update(id, data) {
        return apiRequest(`/role-sessions/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
        });
    },
    delete(id) {
        return apiRequest(`/role-sessions/${id}`, { method: 'DELETE' });
    }
};

// ---- Auth Guard ----
function requireAuth() {
    if (!getAccessToken()) {
        window.location.href = 'index.html';
        return false;
    }
    return true;
}
