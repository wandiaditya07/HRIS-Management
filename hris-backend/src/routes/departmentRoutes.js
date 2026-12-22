const express = require('express');
const router = express.Router();
const departmentController = require('../controllers/departmentController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

router.get('/', protect, departmentController.getAllDepartments);
router.post('/', protect, isAdmin, departmentController.createDepartment);
router.put('/:id', protect, isAdmin, departmentController.updateDepartment);
router.delete('/:id', protect, isAdmin, departmentController.deleteDepartment);

module.exports = router;
