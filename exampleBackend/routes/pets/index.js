const express = require('express');
const AuthService = require('../../services/authService');
const PetController = require('../../controllers/pet/PetController');

const router = express.Router();

router.get('/pets', AuthService.authorize, PetController.getPets);
router.post('/pets', AuthService.authorize, PetController.createPet);
router.post('/pets/:guid', AuthService.authorize, PetController.deletePet);
router.put('/pets/:guid', AuthService.authorize, PetController.updatePet);
router.get('/pets/:guid', AuthService.authorize, PetController.getPet);

module.exports = router;