// login.js - Login page logic

// Nếu đã đăng nhập, redirect
if (getAccessToken()) {
    window.location.href = 'dashboard.html';
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideAlert('loginAlert');

    const mssv = document.getElementById('mssv').value.trim();
    const password = document.getElementById('password').value;
    const btn = document.getElementById('loginBtn');

    if (!mssv || !password) {
        showAlert('loginAlert', 'Vui lòng nhập đầy đủ thông tin');
        return;
    }

    btn.disabled = true;
    btn.textContent = 'Đang đăng nhập...';

    try {
        await AuthAPI.login(mssv, password);
        showToast('Đăng nhập thành công!', 'success');
        setTimeout(() => {
            window.location.href = 'dashboard.html';
        }, 500);
    } catch (error) {
        showAlert('loginAlert', error.message || 'Đăng nhập thất bại');
        btn.disabled = false;
        btn.textContent = 'Đăng nhập';
    }
});
