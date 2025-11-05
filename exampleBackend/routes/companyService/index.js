const express = require('express');
const AuthService = require('../../services/authService');
const CompanyServicesController = require('../../controllers/companyServices/CompanyServicesController');

const router = express.Router();

router.get('/company/service', AuthService.authorize, CompanyServicesController.getCompanyServices);
router.post('/company/service', AuthService.authorize, CompanyServicesController.createCompanyServices);
router.put('/company/service', AuthService.authorize, CompanyServicesController.updateCompanyServices);
router.post('/company/service/delete', AuthService.authorize, CompanyServicesController.deleteCompanyServices);
module.exports = router;