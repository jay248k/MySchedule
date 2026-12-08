const express = require('express');
const router = express.Router();
const workSessionController = require('../controllers/workSessionController');
const { authenticateUser } = require('../middleware/auth');

router.use(authenticateUser);

router.get('/', workSessionController.getAllWorkSessions);
router.get('/active', workSessionController.getActiveWorkSession);
router.post('/active', workSessionController.setActiveWorkSession);
router.delete('/active', workSessionController.clearActiveWorkSession);
router.get('/:id', workSessionController.getWorkSessionById);
router.post('/', workSessionController.createWorkSession);
router.put('/:id', workSessionController.updateWorkSession);
router.delete('/:id', workSessionController.deleteWorkSession);

module.exports = router;
