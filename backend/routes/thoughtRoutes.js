const express = require('express');
const router = express.Router();
const thoughtController = require('../controllers/thoughtController');
const { authenticateUser } = require('../middleware/auth');

router.use(authenticateUser);

router.get('/', thoughtController.getThoughts);
router.get('/:id', thoughtController.getThoughtById);
router.post('/', thoughtController.createThought);
router.put('/:id', thoughtController.updateThought);
router.delete('/:id', thoughtController.deleteThought);

module.exports = router;

