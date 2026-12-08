const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticateUser } = require('../middleware/auth');

router.use(authenticateUser);

router.get('/', userController.getUserProfile);
router.put('/', userController.updateUserProfile);

module.exports = router;
