const express = require('express');
const router = express.Router();
const payrollController = require('../controllers/payrollController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

router.get('/my-status', protect, payrollController.getMyPayrollStatus);
router.get('/download-slip', protect, payrollController.downloadSlip);

// Pengaturan Formula & Kantor (dapat dibaca semua user untuk radius GPS, diubah oleh Admin)
router.get('/settings', protect, payrollController.getSettings);
router.put('/settings', protect, isAdmin, payrollController.updateSettings);

// Admin Payroll Routes
router.post('/calculate', protect, isAdmin, payrollController.calculatePayroll);
router.post('/update-deduction', protect, isAdmin, payrollController.updatePayrollDeduction);
router.delete('/reset', protect, isAdmin, payrollController.resetPayroll);
router.post('/save', protect, isAdmin, payrollController.savePayroll);

module.exports = router;
