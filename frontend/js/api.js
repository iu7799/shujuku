const API_BASE = "http://localhost:3000"; // 你的 server.js 监听的端口

// 登录
async function login(username, password) {
    const res = await fetch(`${API_BASE}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
    });

    if (!res.ok) return null;
    return await res.json();
}

// 员工打卡
async function checkIn(empId) {
    return fetch(`${API_BASE}/attendance/checkin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empId })
    }).then(r => r.json());
}

async function checkOut(empId) {
    return fetch(`${API_BASE}/attendance/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empId })
    }).then(r => r.json());
}

// 管理员：获取所有员工考勤
async function getAttendanceList() {
    const res = await fetch(`${API_BASE}/attendance`);
    return await res.json();
}

// 管理员：获取员工列表
async function getEmployees() {
    const res = await fetch(`${API_BASE}/employees`);
    return await res.json();
}
