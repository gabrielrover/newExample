const joi = require('joi');
const { sequelize } = require('../../../models');
const { company_status: CompanyStatus } = require('../../../models');
const { company_services: CompanyServices } = require('../../../models');
const { default_status: DefaultStatus } = require('../../../models');
const { Op } = require('sequelize');

const STATUS = {
    PROGRESS: 1,
    FINALIZED: 2,
    CANCELED: 3,
    WAITING: 4
}

const companyServicesSchema = joi.object({
    id: joi.number().optional().messages({
        'number.base': 'ID deve ser um número',
    }),
    name: joi.string().required().messages({
        'string.empty': 'Nome é obrigatório',
        'any.required': 'Nome é obrigatório'
    }),
    cost: joi.number().optional().messages({
        'number.base': 'Custo deve ser um número',
    }),
    description: joi.string().optional(),
    duration_minutes: joi.number().optional().messages({
        'number.base': 'Duração deve ser um número',
    }),
    custom_status_id: joi.number().optional().messages({
        'number.base': 'Status customizado deve ser um número',
    }),
    active: joi.boolean().optional()
});

const CompanyServicesController = {
    createCompanyServices: async (req, res) => {
        try {
            const { error } = companyServicesSchema.validate(req.body);
            if (error) {
                return res.status(400).send({ message: error.details.map(d => d.message).join(', ') });
            }

            const { name, cost, description, duration_minutes, custom_status_id, active } = req.body;

            let currentCustomStatus;
            if (custom_status_id) {
                currentCustomStatus = await CompanyStatus.findOne({
                    where: { id: custom_status_id, company_id: req.current_company.id },
                    attributes: ['id']
                });
                if (!currentCustomStatus) {
                    return res.status(400).send({ message: 'Status customizado não encontrado' });
                }
            }

            const bodyCompanyServices = {
                name,
                cost,
                description,
                custom_status_id: currentCustomStatus?.id,
                created_by: req.current_user.id,
                duration_minutes: duration_minutes || 0,
                active: active,
                company_id: req.current_company.id
            }

            await CompanyServices.create({ ...bodyCompanyServices, company_id: req.current_company.id });
            return res.status(201).send({ message: 'Serviço criado com sucesso' });
        } catch (error) {
            console.error('Erro ao criar serviço:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    updateCompanyServices: async (req, res) => {
        try {
            const { id } = req.body;

            if(!id) {
                return res.status(400).send({ message: 'ID é obrigatório' });
            }

            const companyService = await CompanyServices.findOne({ where: { id, company_id: req.current_company.id } });
            if(!companyService) {
                return res.status(400).send({ message: 'Serviço não encontrado' });
            }

            const { error } = companyServicesSchema.validate(req.body);
            if (error) {
                return res.status(400).send({ message: error.details.map(d => d.message).join(', ') });
            }

            const { name, cost, description, duration_minutes, custom_status_id, active } = req.body;

            let currentCustomStatus;
            if (custom_status_id) {
                currentCustomStatus = await CompanyStatus.findOne({
                    where: { id: custom_status_id, company_id: req.current_company.id },
                    attributes: ['id']
                });
            } else {
                currentCustomStatus = companyService.custom_status_id;
            }

            const bodyCompanyServices = {
                name,
                cost,
                description,
                custom_status_id: currentCustomStatus?.id,
                updated_by: req.current_user.id,
                duration_minutes: duration_minutes || 0,
                active: active,
            }

            await companyService.update(bodyCompanyServices);
            return res.status(200).send({ message: 'Serviço atualizado com sucesso' });
        } catch (error) {
            console.error('Erro ao atualizar serviço:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    deleteCompanyServices: async (req, res) => {
        try {
            const { id } = req.body;

            if(!id) {
                return res.status(400).send({ message: 'ID é obrigatório' });
            }

            const companyService = await CompanyServices.findOne({ where: { id, company_id: req.current_company.id } });
            if(!companyService) {
                return res.status(400).send({ message: 'Serviço não encontrado' });
            }

            await companyService.destroy();
            return res.status(200).send({ message: 'Serviço deletado com sucesso' });
            
        } catch (error) {
            console.error('Erro ao deletar serviço:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    getCompanyServices: async (req, res) => {
        try {
            const { id, name, description, cost, active, custom_status_id } = req.query;

            const where = {};
            if(id) {
                where.id = id;
            }
            if(name) {
                where.name = {
                    [Op.like]: `%${name.trim()}%`
                };
            }
            if(description) {
                where.description = {
                    [Op.like]: `%${description.trim()}%`
                };
            }
            if(cost) {
                where.cost = cost;
            }
            if(active) {
                where.active = active;
            }
           
            if(custom_status_id) {
                where.custom_status_id = {
                    [Op.eq]: custom_status_id
                };
            }

            where.company_id = req.current_company.id;

            const companyServices = await CompanyServices.findAll({ 
                where,
                attributes: ['id', 'name', 'cost', 'description', 'duration_minutes', 'custom_status_id', 'active'],
                include: [{
                    association: CompanyServices.CustomStatus,
                    attributes: ['id', 'name', 'hex_color']
                }]
             });

             const currentCustomStatus = await CompanyStatus.findAll({
                where: { 
                    company_id: req.current_company.id,
                    [Op.or]: [
                        { default_status_id: null },
                        { default_status_id: { [Op.notIn]: [STATUS.FINALIZED, STATUS.CANCELED, STATUS.PROGRESS] } }
                    ]
                },
                attributes: ['id', 'name', 'hex_color']
            }) || [];

            const status = currentCustomStatus;

            return res.status(200).send({ services: companyServices, statusOptions: status });
        } catch (error) {
            console.error('Erro ao buscar serviços:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    }

};

module.exports = CompanyServicesController;