const express = require('express');
const router = express.Router();
const dashboardController = require('../controllers/dashboardController');
const { protect, isAdmin, isOfficer, isManager, isDirektur } = require('../middleware/authMiddleware');

// Unified user summary untuk semua employee (Officer, Manager, Direktur)
router.get('/summary', protect, dashboardController.getUnifiedUserSummary);

// Admin summary
router.get('/admin-summary', protect, isAdmin, dashboardController.getAdminSummary);

// Legacy role-specific aliases (dipertahankan untuk kompatibilitas)
router.get('/officer-summary', protect, isOfficer, dashboardController.getOfficerSummary);
router.get('/manager-summary', protect, isManager, dashboardController.getManagerSummary);
router.get('/direktur-summary', protect, isDirektur, dashboardController.getDirekturSummary);

module.exports = router;
