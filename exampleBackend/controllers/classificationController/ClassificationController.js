const joi = require('joi');
const { sequelize } = require('../../../models');
const {
    company_services: CompanyServices,
    company_status: CompanyStatus,
    pet: Pet,
    owner_pet: OwnerPet
} = require('../../../models');

const ClassificationController = {

    getClassification: async (req, res) => {
        try {

            const services = await CompanyServices.findAll({
                where: { company_id: req.current_company.id },
                attributes: ['id', 'name', 'cost', 'description', 'duration_minutes', 'custom_status_id', 'active'],
                include: [{
                    association: CompanyServices.CustomStatus,
                    attributes: ['id', 'name', 'hex_color']
                }]
            });

            const pets = await Pet.findAll({
                where: { company_id: req.current_company.id },
                attributes: ['id', 'name', 'breed', 'color', 'size', 'weight', 'age', 'birth_date', 'gender', 'neutered', 'owner_id', 'guid'],
                order: [['name', 'ASC']],
                include: [{
                    association: Pet.OwnerPet,
                    attributes: ['name'],
                    as: 'owner'
                }]
            });

            const owners = await OwnerPet.findAll({
                where: { company_id: req.current_company.id },
                attributes: ['id', 'name'],
            });

            return res.status(200).send({ services, pets, owners });
        } catch (error) {
            console.error('Erro ao buscar serviços:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    }

};

module.exports = ClassificationController;