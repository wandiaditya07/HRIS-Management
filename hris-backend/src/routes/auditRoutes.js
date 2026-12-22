const express = require('express');
const router = express.Router();
const auditController = require('../controllers/auditController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

// Immutable read-only audit trail — Admin only
router.get('/', protect, isAdmin, auditController.getAuditLogs);

module.exports = router;
