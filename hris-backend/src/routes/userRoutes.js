const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

// -----------------------------------------------------------------
// PENTING: Semua route di file ini dilindungi oleh DUA middleware
// 1. 'protect': Memastikan user sudah login
// 2. 'isAdmin': Memastikan user yang login adalah Admin
// -----------------------------------------------------------------
router.use(protect, isAdmin);


// @route   POST /api/users
// @desc    Admin membuat data karyawan baru
router.post('/', userController.createUser);

// @route   GET /api/users
// @desc    Admin melihat daftar semua karyawan
router.get('/', userController.getAllUsers);

// @route   GET /api/users/:id
// @desc    Admin melihat detail karyawan
router.get('/:id', userController.getUserById);

// @route   PUT /api/users/:id
// @desc    Admin mengubah data karyawan
router.put('/:id', userController.updateUser);

// @route   DELETE /api/users/:id
// @desc    Admin menghapus data karyawan
router.delete('/:id', userController.deleteUser);

// @route   PATCH /api/users/:id/status
// @desc    Admin mengaktifkan / menonaktifkan (resign) karyawan tanpa menghapus histori
router.patch('/:id/status', userController.toggleUserStatus);

// @route   POST /api/users/bulk-approver
// @desc    Admin mengatur 1 parent approver untuk semua karyawan non-Admin sekaligus
router.post('/bulk-approver', userController.bulkSetApprover);

module.exports = router;