const express = require("express");
const sql = require("mssql");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(express.json());
app.use(cors());

// ====== SQL Server 配置 ======
const config = {
    user: "sa",
    password: "123456",
    server: "localhost",
    database: "AttendanceSystem",
    options: {
        trustServerCertificate: true
    }
};

const poolPromise = sql.connect(config);

// ====== 静态托管前端文件 ======
// 改成挂在 /static 路径下，避免和 / 路由冲突
app.use('/static', express.static(path.join(__dirname, "frontend")));

// 访问 / 时返回登录页面
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "frontend/login.html"));
});

// ========== 登录接口 ==========
app.post("/login", async (req, res) => {
    const { username, password } = req.body;

    try {
        const pool = await poolPromise;
        const result = await pool.request()
            .input("username", sql.NVarChar(50), username)
            .input("password", sql.NVarChar(50), password)
            .query("SELECT * FROM Users WHERE Username=@username AND Password=@password");

        if (result.recordset.length === 0) {
            return res.status(400).send("账号或密码错误");
        }

        res.json(result.recordset[0]);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// ========== 员工签到 ==========
app.post("/attendance/checkin", async (req, res) => {
    const { empId } = req.body;

    try {
        const pool = await poolPromise;

        // 检查是否已经签到但未签退
        const last = await pool.request()
            .input("empId", sql.Int, empId)
            .query("SELECT TOP 1 * FROM Attendance WHERE EmpId=@empId ORDER BY AttId DESC");

        const record = last.recordset[0];
        if (record && record.CheckIn && !record.CheckOut) {
            return res.send({ message: "你已经签到，不能重复签到！" });
        }

        // 使用 SQL Server 自带时间 SYSDATETIME() 插入签到时间
        await pool.request()
            .input("empId", sql.Int, empId)
            .input("status", sql.NVarChar(20), "Working")
            .query(`
                INSERT INTO Attendance (EmpId, CheckIn, Status)
                VALUES (@empId, SYSDATETIME(), @status)
            `);

        res.send({ message: "签到成功！" });

    } catch (err) {
        console.error(err);
        res.status(500).send(err.message);
    }
});

// ========== 员工签退 ==========
app.post("/attendance/checkout", async (req, res) => {
    const { empId } = req.body;

    try {
        const pool = await poolPromise;

        // 找到当天的未签退记录
        const result = await pool.request()
            .input("empId", sql.Int, empId)
            .query(`
                SELECT TOP 1 * 
                FROM Attendance 
                WHERE EmpId=@empId AND CheckOut IS NULL 
                ORDER BY AttId DESC
            `);

        const record = result.recordset[0];

        if (!record) {
            return res.send({ message: "未找到签到记录，不能签退！" });
        }

        // 使用 SQL Server 自带时间 SYSDATETIME() 更新签退时间
        await pool.request()
            .input("attId", sql.Int, record.AttId)
            .input("status", sql.NVarChar(20), "Completed")
            .query(`
                UPDATE Attendance
                SET CheckOut=SYSDATETIME(), Status=@status
                WHERE AttId=@attId
            `);

        res.send({ message: "签退成功！" });

    } catch (err) {
        console.error(err);
        res.status(500).send(err.message);
    }
});
// ========== 管理员：获取全部考勤记录 ==========
app.get("/attendance", async (req, res) => {
    try {
        const pool = await poolPromise;

        const result = await pool.request().query(`
            SELECT A.AttId, A.EmpId, E.EmpName, E.DeptName,
                   A.CheckIn, A.CheckOut, A.Status
            FROM Attendance A
            JOIN Employee E ON A.EmpId = E.EmpId
            ORDER BY A.AttId DESC
        `);

        res.json(result.recordset);

    } catch (err) {
        res.status(500).send(err.message);
    }
});

// ========== 管理员：获取员工列表 ==========
app.get("/employees", async (req, res) => {
    try {
        const pool = await poolPromise;
        const result = await pool.request().query("SELECT * FROM Employee");
        res.json(result.recordset);
    } catch (err) {
        res.status(500).send(err.message);
    }
});

// ====== 启动服务器 ======
app.listen(3000, () => {
    console.log("服务器已启动：http://localhost:3000/");
});
