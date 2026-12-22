const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

// Seluruh laporan hanya untuk Admin
router.get('/attendance', protect, isAdmin, reportController.getAttendanceReport);
router.post('/attendance/update', protect, isAdmin, reportController.updateAttendanceManual);

// Admin-only reports
router.get('/bpjs', protect, isAdmin, reportController.getBPJSReport);
router.get('/tax', protect, isAdmin, reportController.getTaxReport);
router.post('/tax/update', protect, isAdmin, reportController.updateTaxLog);
router.get('/export/:type', protect, isAdmin, reportController.exportExcel);

module.exports = router;
