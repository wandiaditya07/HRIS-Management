const express = require('express');
const router = express.Router();
const rc = require('../controllers/reimbursementController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);
router.post('/', rc.create);
router.get('/my', rc.getMine);
router.get('/approval-list', rc.getForApproval);
router.patch('/:id/approve', rc.approve);
router.patch('/:id/reject', rc.reject);
router.delete('/:id/cancel', rc.cancel);

module.exports = router;
