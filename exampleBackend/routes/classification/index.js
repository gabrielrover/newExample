const express = require('express');
const AuthService = require('../../services/authService');
const ClassificationController = require('../../controllers/classificationController/ClassificationController');

const router = express.Router();

router.get('/classifications', AuthService.authorize, ClassificationController.getClassification);

module.exports = router;