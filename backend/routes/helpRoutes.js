const express = require('express');
const router = express.Router();
const helpController = require('../controllers/helpController');
const { optionalAuth } = require('../middleware/auth');

router.use(optionalAuth);

router.get('/', helpController.getAllHelpGuides);
router.get('/:id', helpController.getHelpGuideById);
router.post('/', helpController.createHelpGuide);
router.put('/:id', helpController.updateHelpGuide);
router.delete('/:id', helpController.deleteHelpGuide);

module.exports = router;

