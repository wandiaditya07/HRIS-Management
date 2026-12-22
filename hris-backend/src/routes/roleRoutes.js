const express = require('express');
const router = express.Router();
const roleController = require('../controllers/roleController');
const { protect, requirePermission } = require('../middleware/authMiddleware');

router.get('/permissions', protect, roleController.getPermissionCatalog);
router.get('/', protect, roleController.getRoles);
router.post('/', protect, requirePermission('rbac.manage'), roleController.createRole);
router.put('/:id', protect, requirePermission('rbac.manage'), roleController.updateRole);
router.delete('/:id', protect, requirePermission('rbac.manage'), roleController.deleteRole);

module.exports = router;
