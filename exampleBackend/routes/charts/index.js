const express = require('express');
const AuthService = require('../../services/authService');
const ChartsController = require('../../controllers/chartsController/ChartsController');

const router = express.Router();

router.get('/charts/total-billed', AuthService.authorize, ChartsController.getTotalBilled);
router.get('/charts/top-services', AuthService.authorize, ChartsController.getTopServices);
router.get('/charts/top-pets', AuthService.authorize, ChartsController.getTotalPetsServices);
router.get('/charts/service-duration', AuthService.authorize, ChartsController.getServiceDuration);

module.exports = router;