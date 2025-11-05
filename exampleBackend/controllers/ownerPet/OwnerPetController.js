const joi = require('joi');
const { sequelize, Sequelize } = require('../../../models');

const { owner_pet: OwnerPet, pet: Pet } = require('../../../models');

const ownerSchema = joi.object({
    name: joi.string().required().messages({
        'string.empty': 'Nome é obrigatório',
        'any.required': 'Nome é obrigatório',
    }),
    email: joi.string().email().required().messages({
        'string.empty': 'Email é obrigatório',
        'string.email': 'Email deve ter um formato válido',
        'any.required': 'Email é obrigatório'
    }),
    phone: joi.string().required().messages({
        'string.empty': 'Telefone é obrigatório',
        'any.required': 'Telefone é obrigatório'
    }),
    document: joi.string().required().messages({
        'string.empty': 'Documento é obrigatório',
        'any.required': 'Documento é obrigatório'
    }),
    street: joi.string().required().messages({
        'string.empty': 'Rua é obrigatória',
        'any.required': 'Rua é obrigatória'
    }),
    number: joi.string().required().messages({
        'string.empty': 'Número é obrigatório',
        'any.required': 'Número é obrigatório'
    }),
    complement: joi.string().required().messages({
        'string.empty': 'Complemento é obrigatório',
        'any.required': 'Complemento é obrigatório'
    }),
    neighborhood: joi.string().required().messages({
        'string.empty': 'Bairro é obrigatório',
        'any.required': 'Bairro é obrigatório'
    }),
    city: joi.string().required().messages({
        'string.empty': 'Cidade é obrigatória',
        'any.required': 'Cidade é obrigatória'
    }),
    state: joi.string().required().messages({
        'string.empty': 'Estado é obrigatório',
        'any.required': 'Estado é obrigatório'
    }),
    zipcode: joi.string().required().messages({
        'string.empty': 'CEP é obrigatório',
        'any.required': 'CEP é obrigatório'
    }),
});

const OwnerPetController = {

    createOwnerPet: async (req, res) => {
        try {
            const { error } = ownerSchema.validate(req.body);
            if(error) {
                return res.status(400).send({message: error.details.map(d => d.message).join(', ')});
            }

            const { name, email, phone, document, street, number, complement, neighborhood, city, state, zipcode } = req.body;

            const currentOwner = await OwnerPet.findAll({ where: { 
                document, 
                company_id: req.current_company.id 
            } });

            if(currentOwner.length > 0) {
                return res.status(400).send({ message: 'Já cadastrado na empresa'});
            }

            const bodyOwnerPet = {
                name,
                email,
                phone,
                document,
                street,
                number,
                complement,
                neighborhood,
                city,
                state,
                zipcode,
                created_by: req.current_user.id
            }

            const ownerPet = await OwnerPet.create({...bodyOwnerPet, company_id: req.current_company.id});

            return res.status(201).send({ data: ownerPet });
        } catch (error) {
            console.error('Erro ao criar proprietário:', error);
            return res.status(500).send({message: 'Ocorreu um erro' });
        }
    },
    getOwnerPet: async (req, res) => {
        try {
            const { id } = req.params;
            const ownerPet = await OwnerPet.findOne({ where: { id, company_id: req.current_company.id } });
            if(!ownerPet) {
                return res.status(400).send({ message: 'Proprietário não encontrado' });
            }
            return res.status(200).send({ ownerPet });
        } catch (error) {
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    getOwnerPets: async (req, res) => {
        try {
            const {document,email,name,pet_id} = req.query;
            const where = {};
            const wherePet = {};
            
            if(document) {
                const formatedDocument = document.replace(/\./g, '').replace(/-/g, '');
                where.document = formatedDocument;
            }
            if(email) {
                where.email = email;
            }
            if(name) {
                where.name = {
                    [Sequelize.Op.like]: `%${name}%`
                };
            }
            if(pet_id) {
                wherePet.id = pet_id;
            }

            const includeOptions = [{
                association: OwnerPet.Pets,
                attributes: ['id', 'name'],
                required: false
            }];

            if(pet_id) {
                includeOptions[0].where = wherePet;
                includeOptions[0].required = true;
            }

            const ownerPets = await OwnerPet.findAndCountAll({ 
                where: {
                    ...where,
                    company_id: req.current_company.id
                },
                include: includeOptions,
                order: [['name', 'ASC']]
            });
            return res.status(200).send({owners: ownerPets.rows, count: ownerPets.count});
        } catch (error) {
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    deleteOwnerPet: async (req, res) => {
        
        let transaction;
        try {
            const { id } = req.params;

            const ownerPet = await OwnerPet.findOne({ 
                where: { id, company_id: req.current_company.id },
                include: [{
                    association: OwnerPet.Pets,
                    attributes: ['name'],
                }]
            });

            if(!ownerPet) {
                return res.status(400).send({ message: 'Dono não encontrado' });
            }

            transaction = await sequelize.transaction();
            if(ownerPet.pets.length > 0) {
                await Pet.update({
                    deleted_by: req.current_user.id,
                    deleted_at: new Date()
                }, { where: { owner_id: id, company_id: req.current_company.id }, transaction });

            }

            await OwnerPet.update({
                deleted_at: new Date(),
                deleted_by: req.current_user.id
            }, { where: { id, company_id: req.current_company.id }, transaction });

            // await OwnerPet.destroy({ where: { id, company_id: req.current_company.id } });
            await transaction.commit();
            return res.status(200).send({ message: 'Dono deletado com sucesso' });
        } catch (error) {
            console.error('Erro ao deletar dono:', error);
            await transaction?.rollback();
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    updateOwnerPet: async (req, res) => {
        try {
            const { id } = req.params;
            const {error} = ownerSchema.validate(req.body);
            if(error) {
                return res.status(400).send({message: error.details.map(d => d.message).join(', ')});
            }
            const { name, email, phone, document, street, number, complement, neighborhood, city, state, zipcode } = req.body;
            const bodyOwnerPet = { name, email, phone, document, street, number, complement, neighborhood, city, state, zipcode };

            await OwnerPet.update(bodyOwnerPet, { where: { id, company_id: req.current_company.id } });
            return res.status(200).send({ message: 'Dono atualizado com sucesso' });
        } catch (error) {
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    }
};

module.exports = OwnerPetController;