const express = require('express');
const AuthService = require('../../services/authService');
const StatusController = require('../../controllers/status/StatusController');

const router = express.Router();

router.get('/config/status', AuthService.authorize, StatusController.getStatus);
router.put('/config/status', AuthService.authorize, StatusController.updateStatus);

module.exports = router;