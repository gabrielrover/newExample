const express = require('express');
const AuthService = require('../../services/authService');
const CompanyController = require('../../controllers/CompanyController');

const router = express.Router();

router.get('/companies', AuthService.authorize, CompanyController.getCompanies);
router.post('/companies', AuthService.authorize, CompanyController.createCompany);
router.get('/companies/:guid', AuthService.authorize, CompanyController.getCompany);
router.put('/companies/:guid', AuthService.authorize, CompanyController.updateCompany);
router.post('/companies/:guid/delete', AuthService.authorize, CompanyController.deleteCompany);

module.exports = router;