const express = require('express');
const router = express.Router();
const kpiController = require('../controllers/kpiController');
const { protect, isAdmin } = require('../middleware/authMiddleware');

router.use(protect);

router.get('/', kpiController.getKpiList);
router.get('/my', kpiController.getMyKpi);
router.post('/evaluate', kpiController.evaluateKpi);
router.post('/auto-generate', isAdmin, kpiController.autoGenerateKpi);

module.exports = router;
