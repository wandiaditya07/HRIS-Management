const express = require('express');
const router = express.Router();
const holidayController = require('../controllers/holidayController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

router.get('/', protect, holidayController.getHolidays);
router.post('/', protect, isAdmin, holidayController.createHoliday);
router.delete('/:id', protect, isAdmin, holidayController.deleteHoliday);

module.exports = router;
