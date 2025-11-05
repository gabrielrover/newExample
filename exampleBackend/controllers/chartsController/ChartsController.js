const joi = require('joi');
const moment = require('moment');
const { sequelize } = require('../../../models');
const {
    service: Service,
    company_service: CompanyService
} = require('../../../models');
const { Op } = require('sequelize');


const STATUS = {
    PROGRESS: 1,
    FINALIZED: 2,
    CANCELED: 3,
    WAITING: 4
}

const ChartsController = {

    getTotalBilled: async (req, res) => {
        try {

            const services = await Service.findAll({
                where: { company_id: req.current_company.id },
                attributes: ['id', 'total_cost', 'created_at'],
                order: [['created_at', 'DESC']]
            });

            // Agrupar serviços por mês de atendimento
            const monthlyData = {};
            
            services.forEach(service => {
                if (service.total_cost && service.created_at) {
                    const momentDate = moment(service.created_at);
                    const monthKey = momentDate.format('YYYY-MM');
                    const monthName = momentDate.locale('pt-br').format('MMMM [de] YYYY');
                    
                    if (!monthlyData[monthKey]) {
                        monthlyData[monthKey] = {
                            dataLabel: monthName.charAt(0).toUpperCase() + monthName.slice(1),
                            value: 0
                        };
                    }
                    monthlyData[monthKey].value += service.total_cost * 100;
                }
            });

            // Converter para array e ordenar por data
            const results = Object.values(monthlyData).sort((a, b) => {
                const dateA = moment(a.dataLabel, 'MMMM [de] YYYY', 'pt-br');
                const dateB = moment(b.dataLabel, 'MMMM [de] YYYY', 'pt-br');
                return dateA - dateB;
            });
          
            return res.status(200).send({ result: results });
        } catch (error) {
            console.error('Erro ao buscar serviços:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    getTopServices: async (req, res) => {
        try {
            const services = await Service.findAll({
                where: { company_id: req.current_company.id },
                attributes: ['id', 'service_id', 'created_at'],
                include: [{
                    association: Service.CompanyService,
                    attributes: ['id', 'name', 'cost'],
                    paranoid: true,
                }],
                order: [['created_at', 'DESC']]
            });

            const monthlyServices = {};
            
            services.forEach(service => {
                if (service.created_at && service.company_service) {
                    const momentDate = moment(service.created_at);
                    const monthKey = momentDate.format('YYYY-MM');
                    const monthName = momentDate.locale('pt-br').format('MMMM [de] YYYY');
                    
                    if (!monthlyServices[monthKey]) {
                        monthlyServices[monthKey] = {
                            month: monthName.charAt(0).toUpperCase() + monthName.slice(1),
                            services: {}
                        };
                    }
                    
                    const serviceId = service.service_id;
                    const serviceName = service.company_service?.name;
                    
                    if (!monthlyServices[monthKey].services[serviceId]) {
                        monthlyServices[monthKey].services[serviceId] = {
                            id: serviceId,
                            name: serviceName,
                            count: 0,
                            cost: service.company_service?.cost
                        };
                    }
                    
                    monthlyServices[monthKey].services[serviceId].count += 1;
                }
            });

            const result = [];
            
            Object.keys(monthlyServices).forEach(monthKey => {
                const monthData = monthlyServices[monthKey];
                const servicesArray = Object.values(monthData.services)
                    .sort((a, b) => b.count - a.count);
                
                servicesArray.forEach(service => {
                    result.push({
                        dataLabel: service.name,
                        value: service.count
                    });
                });
            });
            
            // Ordenar por data do mês (mais recente primeiro)
            result.sort((a, b) => {
                const dateA = moment(a.dataLabel, 'MMMM [de] YYYY', 'pt-br');
                const dateB = moment(b.dataLabel, 'MMMM [de] YYYY', 'pt-br');
                return dateB - dateA;
            });

            return res.status(200).send({ result });
        } catch (error) {
            console.error('Erro ao buscar serviços:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    getTotalPetsServices: async (req, res) => {
        try {
            const services = await Service.findAll({
                where: { company_id: req.current_company.id },
                attributes: ['id', 'pet_id', 'created_at'],
                include: [{
                    association: Service.Pet,
                    attributes: ['id', 'name', 'breed'],
                }],
                order: [['created_at', 'DESC']]
            });

            // Agrupar serviços por pet
            const petsData = {};
            
            services.forEach(service => {
                if (service.pet) {
                    const petId = service.pet.id;
                    const petName = service.pet.name;
                    const petBreed = service.pet.breed;
                    
                    if (!petsData[petId]) {
                        petsData[petId] = {
                            id: petId,
                            name: petName,
                            breed: petBreed,
                            servicesCount: 0
                        };
                    }
                    petsData[petId].servicesCount += 1;
                }
            });

            const results = Object.values(petsData)
                .sort((a, b) => b.servicesCount - a.servicesCount)
                .map(pet => ({
                    dataLabel: `${pet.name} (${pet.breed})`,
                    value: pet.servicesCount
                }));

            return res.status(200).send({ result: results });
        } catch (error) {
            console.error('Erro ao buscar top pets mais atendidos:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

    getServiceDuration: async (req, res) => {
        try {
            const services = await Service.findAll({
                where: { 
                    company_id: req.current_company.id,
                    duration_minutes: { [Op.ne]: null }, // Apenas serviços com duração definida
                    status_id: [STATUS.FINALIZED]
                },
                attributes: ['id', 'duration_minutes', 'created_at'],
                include: [{
                    association: Service.CompanyService,
                    attributes: ['id', 'name'],
                    paranoid: false,
                }],
                limit: 10,
                order: [['duration_minutes', 'DESC']] // Ordenar por duração (mais demorados primeiro)
            });

            // Mapear cada serviço individual com seu tempo de atendimento
            const results = services
                .filter(service => service.duration_minutes)
                .map(service => ({
                    dataLabel: `Idenficação ${service.id}`,
                    value: service.duration_minutes,
                }));

            return res.status(200).send({ result: results });
        } catch (error) {
            console.error('Erro ao buscar tempo de atendimento por serviço:', error);
            return res.status(500).send({ message: 'Ocorreu um erro' });
        }
    },

};

module.exports = ChartsController;