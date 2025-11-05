const express = require('express');
const AuthService = require('../../services/authService');
const ServiceController = require('../../controllers/serviceController/ServiceController');

const router = express.Router();

router.get('/services', AuthService.authorize, ServiceController.getServices);
router.post('/services', AuthService.authorize, ServiceController.createService);
router.post('/services/:guid/finish', AuthService.authorize, ServiceController.finishService);
router.post('/services/:guid/cancel', AuthService.authorize, ServiceController.cancelService);
router.post('/services/:guid/start', AuthService.authorize, ServiceController.startService);

module.exports = router;