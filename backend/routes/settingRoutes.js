const express = require('express');
const router = express.Router();
const settingController = require('../controllers/settingController');
const { authenticateUser } = require('../middleware/auth');

router.use(authenticateUser);

router.get('/', settingController.getSettings);
router.put('/', settingController.updateSettings);

module.exports = router;
