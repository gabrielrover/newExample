const {
    service: Service,
    company_services: CompanyServices,
    pet: Pet,
    default_status: DefaultStatus,
    company_status: CompanyStatus,
    whatsapp_queue: WhatsappQueue,
    sequelize
} = require('../../../models');
const { Op } = require('sequelize');
const moment = require('moment');
const whatsappMessages = require('../../services/whatsapp');


const STATUS = {
    PROGRESS: 1,
    FINALIZED: 2,
    CANCELED: 3,
    WAITING: 4
}

const ServiceController = {
    getServices: async (req, res) => {
        try {
            const { id, owner_id, pet_id, service_id, start_date, end_date, hide_finalized = false } = req.query;
            const where = {};
            const wherePet = {};

            let page = parseInt(req.query.page) || 1;
            let limit = parseInt(req.query.limit) || 10;

            page = Math.max(1, page);
            limit = Math.max(1, Math.min(100, limit));

            if (id) {
                where.id = id;
            }
            if (owner_id) {
                wherePet.owner_id = owner_id;
            }
            if (pet_id) {
                where.pet_id = pet_id;
            }
            if (service_id) {
                where.service_id = service_id;
            }
            if (start_date && end_date) {
                const startOfDay = moment(start_date).startOf('day').toDate();
                const endOfStartDay = moment(start_date).endOf('day').toDate();
                const endOfEndDay = moment(end_date).endOf('day').toDate();

                where.created_at = {
                    [Op.gte]: startOfDay,
                    [Op.lte]: endOfStartDay
                };
                where.finished_at = {
                    [Op.lte]: endOfEndDay
                };
            } else if (start_date) {
                const startOfDay = moment(start_date).startOf('day').toDate();
                const endOfDay = moment(start_date).endOf('day').toDate();

                where.created_at = {
                    [Op.gte]: startOfDay,
                    [Op.lte]: endOfDay
                };
            } else if (end_date) {
                const startOfDay = moment(end_date).startOf('day').toDate();
                const endOfDay = moment(end_date).endOf('day').toDate();

                where.finished_at = {
                    [Op.gte]: startOfDay,
                    [Op.lte]: endOfDay
                };
            }

            if (hide_finalized) {
                where.status_id = { [Op.notIn]: [STATUS.FINALIZED, STATUS.CANCELED] };
            }

            where.company_id = req.current_company.id;

            const services = await Service.findAndCountAll({
                where,
                attributes: ['id', 'guid', 'status_id', 'custom_status_id', 'started_at', 'finished_at', 'canceled_at', 'duration_minutes', 'total_cost', 'pet_id', 'service_id', 'updated_at', 'created_at'],
                include: [{
                    association: Service.Pet,
                    where: wherePet,
                    attributes: ['id', 'name', 'breed', 'color', 'size', 'weight', 'age', 'birth_date', 'gender', 'neutered', 'owner_id', 'guid'],
                    include: [{
                        association: Pet.OwnerPet,
                        attributes: ['id', 'name', 'phone', 'email', 'document'],
                        as: 'owner'
                    }]
                }, {
                    association: Service.CompanyService,
                    attributes: ['id', 'name', 'cost', 'description', 'duration_minutes', 'custom_status_id', 'active', 'deleted_at'],
                    paranoid: false,
                }, {
                    association: Service.CustomStatus,
                    attributes: ['id', 'name', 'hex_color']
                }, {
                    association: Service.DefaultStatus,
                    attributes: ['id', 'name', 'hex_color']
                }],
                limit: limit,
                offset: (page - 1) * limit,
                order: [['id', 'DESC']]
            });

            return res.status(200).send({
                services: services.rows,
                total: services.count
            });
        } catch (error) {
            console.error('Erro ao buscar serviços:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    createService: async (req, res) => {
        
        let transaction;
        try {
            const { pet_id, service_id } = req.body;

            if (!pet_id) {
                return res.status(400).send({ message: 'ID do pet é obrigatório' });
            }

            if (!service_id) {
                return res.status(400).send({ message: 'ID do serviço é obrigatório' });
            }

            const existingPet = await Pet.findOne({
                where: { id: pet_id, company_id: req.current_company.id },
                include: [{
                    association: Pet.OwnerPet,
                    attributes: ['id', 'name', 'phone'],
                    as: 'owner'
                }]
            });
            if (!existingPet) {
                return res.status(400).send({ message: 'Pet não encontrado' });
            }

            const existingService = await CompanyServices.findOne({
                where: { id: service_id, company_id: req.current_company.id },
                include: [{
                    association: CompanyServices.CustomStatus,
                    attributes: ['id', 'name', 'hex_color']
                }]
            });

            if (!existingService) {
                return res.status(400).send({ message: 'Serviço não encontrado' });
            }

            let customStatusId;
            if (!existingService.custom_status_id) {
                customStatusId = await CompanyStatus.findOne({
                    where: { company_id: req.current_company.id, default_status_id: STATUS.WAITING },
                    attributes: ['id']
                });
                customStatusId = customStatusId?.id;
            }

            const userId = req.current_user.id;

            customStatusId = existingService.custom_status_id || customStatusId;

            const bodyService = {
                pet_id,
                service_id,
                created_by: userId,

                status_id: STATUS.WAITING,
                custom_status_id: customStatusId,
                company_id: req.current_company.id
            };

            transaction = await sequelize.transaction();

            await Service.create(bodyService, { transaction });

            try {
                await whatsappMessages.sendToQueue({
                    phoneNumber: existingPet.owner.phone,
                    message: `Olá, *${existingPet.owner.name}*!
Somos da *${req.current_company.name}* e temos uma ótima notícia: o serviço ${existingService.name} foi confirmado para o seu pet *${existingPet.name}*!
Em parceria com a *PetLive*, disponibilizaremos um link exclusivo para você acompanhar o atendimento *AO VIVO*.

*ESSA MENSAGEM É AUTOMÁTICA, NÃO RESPONDA!*`,
                    companyId: req.current_company.id,
                    metadata: {
                        service_id: existingService.id,
                        pet_id: existingPet.id
                    },
                    transactionContext: transaction
                });
            } catch (error) {
                //lembrar de colocar na fila novamente
                console.error('Erro ao colocar mensagem na fila do WhatsApp:', error);
            }

            await transaction.commit();

            return res.status(201).send({ message: 'Serviço criado com sucesso' });
        } catch (error) {

            if (transaction) {
                await transaction.rollback();
            }
            console.error('Erro ao criar serviço:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    startService: async (req, res) => {
        let transaction;
        try {
            const { guid } = req.params;
            if (!guid) {
                return res.status(400).send({ message: 'GUID é obrigatório' });
            }

            const service = await Service.findOne({
                where: { guid, company_id: req.current_company.id, status_id: STATUS.WAITING },
                attributes: ['id', 'status_id', 'custom_status_id', 'created_at', 'guid', 'pet_id'],
                include: [
                    {
                        association: Service.CustomStatus,
                        attributes: ['id', 'name', 'hex_color']
                    },
                    {
                        association: Service.Pet,
                        attributes: ['id', 'name', 'owner_id'],
                        include: [
                            {
                                association: Pet.OwnerPet,
                                attributes: ['id', 'name', 'phone']
                            }
                        ]
                    }
                ]
            });

            if (!service) {
                return res.status(400).send({ message: 'Serviço não encontrado' });
            }

            if (service.status_id === STATUS.PROGRESS) {
                return res.status(400).send({ message: 'Serviço já iniciado' });
            }

            const nextStatus = await CompanyStatus.findOne({
                where: { company_id: req.current_company.id, default_status_id: STATUS.PROGRESS },
                attributes: ['id']
            });

            const startedAt = new Date();
            const bodyService = {
                started_at: startedAt,
                started_by: req.current_user.id,
                status_id: STATUS.PROGRESS,
                updated_by: req.current_user.id,
                custom_status_id: nextStatus?.id
            };

            transaction = await sequelize.transaction();
            await service.update(bodyService, { transaction });
            try{
                await whatsappMessages.sendToQueue({
                    phoneNumber: service.pet.owner.phone,
                    message: `Olá, *${service.pet.owner.name}*!
Viemos informar que o serviço *${req.current_company.name}* foi iniciado para o seu pet *${service.pet.name}*!

acompanhe o atendimento *AO VIVO* através do link: https://petlive.com.br/atendimento/${service.guid}

*Essa mensagem é automática, não responda!*`,
                    companyId: req.current_company.id,
                    metadata: {
                        service_id: service.id,
                        pet_id: service.pet_id
                    },
                    transactionContext: transaction
                }, { transaction });
            } catch (error) {
                //lembrar de colocar na fila novamente
                console.error('Erro ao colocar mensagem na fila do WhatsApp:', error);
            }
            await transaction.commit();
            return res.status(200).send({ message: 'Serviço iniciado com sucesso' });
        } catch (error) {
            if (transaction) {
                await transaction.rollback();
            }
            console.error('Erro ao iniciar serviço:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    cancelService: async (req, res) => {
        let transaction;
        try {
            const { guid } = req.params;
            if (!guid) {
                return res.status(400).send({ message: 'GUID é obrigatório' });
            }

            const service = await Service.findOne({
                where: { guid, company_id: req.current_company.id, status_id: [STATUS.PROGRESS, STATUS.WAITING] },
                attributes: ['id', 'status_id', 'custom_status_id', 'created_at', 'guid', 'pet_id', 'service_id'],
                include: [
                    {
                        association: Service.CustomStatus,
                        attributes: ['id', 'name', 'hex_color']
                    },
                    {
                        association: Service.CompanyService,
                        attributes: ['id', 'cost', 'name']
                    },
                    {
                        association: Service.Pet,
                        attributes: ['id', 'name', 'owner_id'],
                        include: [
                            {
                                association: Pet.OwnerPet,
                                attributes: ['id', 'name', 'phone']
                            }
                        ]
                    }
                ]
            });

            if (!service) {
                return res.status(400).send({ message: 'Serviço não encontrado' });
            }

            const totalCost = service.company_service?.cost || 0;

            const nextStatus = await CompanyStatus.findOne({
                where: { company_id: req.current_company.id, default_status_id: 3 },
                attributes: ['id']
            }
            );

            const canceledAt = new Date();
            const durationMinutes = Math.round(moment(canceledAt).diff(moment(service.created_at), 'minutes', true));
            const bodyService = {
                canceled_at: canceledAt,
                canceled_by: req.current_user.id,
                status_id: STATUS.CANCELED,
                updated_by: req.current_user.id,
                custom_status_id: nextStatus?.id,
                total_cost: totalCost,
                duration_minutes: durationMinutes
            };
            transaction = await sequelize.transaction();
            await service.update(bodyService, { transaction });
            try{
                await whatsappMessages.sendToQueue({
                    phoneNumber: service.pet.owner.phone,
                    message: `Olá, *${service.pet.owner.name}*!
Viemos informar que o serviço *${service.company_service.name}* foi cancelado para o seu pet *${service.pet.name}*!

*Essa mensagem é automática, não responda!*`,
                    companyId: req.current_company.id,
                    metadata: {
                        service_id: service.id,
                        pet_id: service.pet_id
                    },
                    transactionContext: transaction
                });
            } catch (error) {
                //lembrar de colocar na fila novamente
                console.error('Erro ao colocar mensagem na fila do WhatsApp:', error);
            }
            await transaction.commit();
            return res.status(200).send({ message: 'Serviço cancelado com sucesso' });
        } catch (error) {
            console.error('Erro ao cancelar serviço:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },
    finishService: async (req, res) => {
        let transaction;
        try {
            const { guid } = req.params;
            if (!guid) {
                return res.status(400).send({ message: 'GUID é obrigatório' });
            }

            const service = await Service.findOne({
                where: { guid, company_id: req.current_company.id },
                attributes: ['id', 'status_id', 'custom_status_id', 'created_at'],
                include: [
                    {
                        association: Service.CustomStatus,
                        attributes: ['id', 'name', 'hex_color']
                    },
                    {
                        association: Service.CompanyService,
                        attributes: ['id', 'cost', 'name']
                    },
                    {
                        association: Service.Pet,
                        attributes: ['id', 'name', 'owner_id'],
                        include: [
                            {
                                association: Pet.OwnerPet,
                                attributes: ['id', 'name', 'phone']
                            }
                        ]
                    }
                ]
            });

            if (!service) {
                return res.status(400).send({ message: 'Serviço não encontrado' });
            }

            if (service.status_id === STATUS.FINALIZED) {
                return res.status(400).send({ message: 'Serviço já finalizado' });
            }

            if (service.status_id === STATUS.CANCELED) {
                return res.status(400).send({ message: 'Serviço foi cancelado e não pode ser finalizado' });
            }



            const totalCost = service.company_service?.cost || 0;

            const nextStatus = await CompanyStatus.findOne({
                where: { company_id: req.current_company.id, default_status_id: 2 },
                attributes: ['id']
            }
            );

            const finishedAt = new Date();
            const durationMinutes = Math.round(moment(finishedAt).diff(moment(service.created_at), 'minutes', true));
            const bodyService = {
                finished_at: finishedAt,
                finished_by: req.current_user.id,
                status_id: STATUS.FINALIZED,
                updated_by: req.current_user.id,
                custom_status_id: nextStatus?.id,
                total_cost: totalCost,
                duration_minutes: durationMinutes
            };

            transaction = await sequelize.transaction();
            await service.update(bodyService, { transaction });
            try{
                await whatsappMessages.sendToQueue({
                    phoneNumber: service.pet.owner.phone,
                    message: `Olá, *${service.pet.owner.name}*!
Viemos informar que o serviço *${service.company_service.name}* foi finalizado para o seu pet *${service.pet.name}*!

Obrigado por escolher a *${req.current_company.name}*!

A *PetLive* agradece pela confiança!
*Essa mensagem é automática, não responda!*`,
                    companyId: req.current_company.id,
                    metadata: {
                        service_id: service.id,
                        pet_id: service.pet_id
                    },
                    transactionContext: transaction
                });
            } catch (error) {
                //lembrar de colocar na fila novamente
                console.error('Erro ao colocar mensagem na fila do WhatsApp:', error);
            }
            await transaction.commit();
            return res.status(200).send({ message: 'Serviço finalizado com sucesso' });
        } catch (error) {
            console.error('Erro ao finalizar serviço:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    }
}

module.exports = ServiceController;