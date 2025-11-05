const express = require('express');
const AuthService = require('../../services/authService');
const OwnerPetController = require('../../controllers/OwnerPet/OwnerPetController');

const router = express.Router();

router.get('/owners', AuthService.authorize, OwnerPetController.getOwnerPets);
router.post('/owners', AuthService.authorize, OwnerPetController.createOwnerPet);
router.post('/owners/:id', AuthService.authorize, OwnerPetController.deleteOwnerPet);
router.put('/owners/:id', AuthService.authorize, OwnerPetController.updateOwnerPet);
router.get('/owners/:id', AuthService.authorize, OwnerPetController.getOwnerPet);

module.exports = router;