const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const attendanceRoutes = require('./attendanceRoutes');
const pengajuanRoutes = require('./pengajuanRoutes');
const userRoutes = require('./userRoutes');
const dashboardRoutes = require('./dashboardRoutes');
const departmentRoutes = require('./departmentRoutes');
const reportRoutes = require('./reportRoutes');
const payrollRoutes = require('./payrollRoutes');
const kpiRoutes = require('./kpiRoutes');
const holidayRoutes = require('./holidayRoutes');
const auditRoutes = require('./auditRoutes');
const notificationRoutes = require('./notificationRoutes');
const roleRoutes = require('./roleRoutes');
const reimbursementRoutes = require('./reimbursementRoutes');

router.use('/auth', authRoutes);
router.use('/attendance', attendanceRoutes);
router.use('/pengajuan', pengajuanRoutes);
router.use('/users', userRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/departments', departmentRoutes);
router.use('/reports', reportRoutes);
router.use('/payroll', payrollRoutes);
router.use('/kpi', kpiRoutes);
router.use('/holidays', holidayRoutes);
router.use('/audit', auditRoutes);
router.use('/notifications', notificationRoutes);
router.use('/roles', roleRoutes);
router.use('/reimbursements', reimbursementRoutes);

module.exports = router;
