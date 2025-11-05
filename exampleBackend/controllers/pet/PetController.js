const Joi = require('joi');
const { pet: Pet, owner_pet: OwnerPet } = require('../../../models');
const { Op } = require('sequelize');

// const { ownerPet } = require('../../../models');

const petSchema = Joi.object({
    name: Joi.string().required().messages({
        'string.empty': 'Nome é obrigatório',
        'any.required': 'Nome é obrigatório',
    }),
    color: Joi.string().required().messages({
        'string.empty': 'Cor é obrigatória',
        'any.required': 'Cor é obrigatória',
    }),
    size: Joi.string().required().messages({
        'string.empty': 'Tamanho é obrigatório',
        'any.required': 'Tamanho é obrigatório',
    }),
    weight: Joi.string().required().messages({
        'string.empty': 'Peso é obrigatório',
        'any.required': 'Peso é obrigatório',
    }),
    gender: Joi.string().required().messages({
        'string.empty': 'Gênero é obrigatório',
        'any.required': 'Gênero é obrigatório',
    }),
    neutered: Joi.boolean().required().messages({
        'boolean.empty': 'Castrado é obrigatório',
        'any.required': 'Castrado é obrigatório',
    }),
    age: Joi.string().optional(),
    birth_date: Joi.string().optional(),
    breed: Joi.string().optional(),
    owner_id: Joi.string().required().messages({
        'string.empty': 'Id do proprietário é obrigatório',
        'any.required': 'Id do proprietário é obrigatório',
    }),
});

const PetController = {
    getPets: async (req, res) => {
        try {

            const {name, breed, color, size, weight, age, birth_date, gender, neutered, owner_id} = req.query;
            const where = {};
            if(name) {
                where.name = {
                    [Op.like]: `%${name}%`
                };
            }
            if(breed) {
                where.breed = breed;
            }
            if(color) {
                where.color = color;
            }
            if(size) {
                where.size = size;
            }
            if(weight) {
                where.weight = weight;
            }
            if(age) {
                where.age = age;
            }
            if(birth_date) {
                where.birth_date = birth_date;
            }
            if(gender) {
                where.gender = gender;
            }
            if(neutered) {
                where.neutered = neutered;
            }
            if(owner_id) {
                where.owner_id = owner_id;
            }
            const pets = await Pet.findAll({
                where: {
                    ...where,
                    company_id: req.current_company.id
                },
                attributes: ['id', 'name', 'breed', 'color', 'size', 'weight', 'age', 'birth_date', 'gender', 'neutered', 'owner_id', 'guid'],
                order: [['name', 'ASC']],
                include: [{
                    association: Pet.OwnerPet,
                    attributes: ['name'],
                    as: 'owner'
                }]
            });

            return res.status(200).send({ pets });
        } catch (error) {
            return res.status(500).send({ error: error.message });
        }
    },
    createPet: async (req, res) => {
        try {
            const { error } = petSchema.validate(req.body);
            if (error) {
                return res.status(400).send({ message: error.details.map(d => d.message).join(', ') });
            }
            const { name, color, size, weight, gender, neutered, owner_id, breed, age, birth_date } = req.body;

            const existingPet = await Pet.findOne({ where: { name, owner_id, company_id: req.current_company.id } });
            if (existingPet) {
                return res.status(400).send({ message: 'O dono já possui um pet com este nome' });
            }

            const existingOwner = await OwnerPet.findOne({ where: { id: owner_id, company_id: req.current_company.id } });
            if (!existingOwner) {
                return res.status(400).send({ message: 'Proprietário não encontrado' });
            }

            const bodyPet = {
                name,
                color,
                size,
                weight,
                gender,
                neutered,
                owner_id,
                breed,
                age,
                birth_date,
                created_by: req.current_user.id
            };
            const pet = await Pet.create({ ...bodyPet, company_id: req.current_company.id });
            return res.status(201).send({ pet });
        } catch (error) {
            console.error('Erro ao criar pet:', error);
            return res.status(500).send({ error: error.message });
        }
    },
    deletePet: async (req, res) => {
        try {
            const { guid } = req.params;

            if(!guid) {
                return res.status(400).send({ message: 'GUID é obrigatório' });
            }

            const pet = await Pet.findOne({ where: { guid, company_id: req.current_company.id } });

            if (!pet) {
                return res.status(400).send({ message: 'Pet não encontrado' });
            }

            await pet.update({ deleted_by: req.current_user.id, deleted_at: new Date() });
            await pet.destroy();
            return res.status(200).send({ message: 'Pet deletado com sucesso' });
        } catch (error) {
            return res.status(500).send({ error: error.message });
        }
    },
    updatePet: async (req, res) => {
        try {
            const { error } = petSchema.validate(req.body);
            if (error) {
                return res.status(400).send({ message: error.details.map(d => d.message).join(', ') });
            }
            const { name, color, size, weight, gender, neutered, owner_id, breed, age, birth_date } = req.body;
            const bodyPet = {
                name,
                color,
                size,
                weight,
                gender,
                neutered,
                owner_id,
                breed,
                age,
                birth_date,
                updated_by: req.current_user.id
            };

            const { guid } = req.params;

            if (!guid) {
                return res.status(400).send({ message: 'GUID é obrigatório' });
            }

            const pet = await Pet.findOne({ where: { guid, company_id: req.current_company.id } });

            if (!pet) {
                return res.status(400).send({ message: 'Pet não encontrado' });
            }

            await pet.update(bodyPet);

            return res.status(200).send();
        } catch (error) {
            return res.status(500).send({ error: error.message });
        }
    },
    getPet: async (req, res) => {
        try {
            const { guid } = req.params;

            if (!guid) {
                return res.status(400).send({ message: 'GUID é obrigatório' });
            }

            const pet = await Pet.findOne({
                where: { guid, company_id: req.current_company.id },
                include: [{
                    association: Pet.OwnerPet,
                    attributes: ['name'],
                    as: 'owner'
                }],
                attributes: ['id', 'name', 'breed', 'color', 'size', 'weight', 'age', 'birth_date', 'gender', 'neutered', 'owner_id', 'guid']
            });

            if (!pet) {
                return res.status(400).send({ message: 'Pet não encontrado' });
            }

            return res.status(200).send({ pet });
        } catch (error) {
            return res.status(500).send({ error: error.message });
        }
    }
}

module.exports = PetController;