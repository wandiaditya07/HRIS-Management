const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

// @route   POST /api/auth/login
// @desc    Login user dan dapatkan token
// @access  Public
router.post('/login', authController.loginUser);

// @route   GET /api/auth/me
// @desc    Dapatkan data user yang sedang login (via token)
// @access  Private (Dilindungi middleware 'protect')
router.get('/me', protect, authController.getMe);

// @route   PUT /api/auth/change-password
// @desc    Ganti password akun yang sedang login
// @access  Private (Dilindungi middleware 'protect')
router.put('/change-password', protect, authController.changePassword);
router.put('/me-contact', protect, authController.updateMyContact);
router.get('/export-my-data', protect, authController.exportMyData);

module.exports = router;