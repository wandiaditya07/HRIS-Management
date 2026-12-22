const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

// Semua route di file ini akan otomatis dilindungi oleh middleware 'protect'
// Artinya, user WAJIB mengirim token JWT untuk mengakses ini
router.use(protect);

// @route   POST /api/attendance/clockin
// @desc    Melakukan clock-in (absensi masuk)
router.post('/clockin', attendanceController.clockIn);

// @route   PATCH /api/attendance/clockout
// @desc    Melakukan clock-out (absensi pulang)
router.patch('/clockout', attendanceController.clockOut);

// @route   GET /api/attendance/my-history
// @desc    Mendapatkan riwayat absensi pribadi
router.get('/my-history', attendanceController.getMyHistory);

// @route   GET /api/attendance/today-status
// @desc    Cek status absensi hari ini
router.get('/today-status', attendanceController.getTodayStatus);

// Route Approval Absensi
router.get('/approval-list', attendanceController.getAttendanceForApproval);
router.patch('/:id/approve', attendanceController.approveAttendance);
// @route   PATCH /api/attendance/:id/reject
// @desc    Menolak absensi (Luar Kantor)
router.patch('/:id/reject', protect, attendanceController.rejectAttendance);

// @route   DELETE /api/attendance/:id
// @desc    Hapus absensi (Admin)
router.delete('/:id', isAdmin, attendanceController.deleteAttendance);

// @route   POST /api/attendance/manual
// @desc    Input Absensi Manual (Admin)
router.post('/manual', isAdmin, attendanceController.manualInput);

module.exports = router;