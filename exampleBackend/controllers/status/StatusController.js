const {
    company_status: CompanyStatus,
    default_status: DefaultStatus
} = require('../../../models');

const StatusController = {
    getStatus: async (req, res) => {
        try {

            const companyId = req.current_company.id;

            const companyStatus = await CompanyStatus.findAll({
                attributes: ['id', 'name', 'type', 'hex_color', 'company_id', 'default_status_id'],
                where: {
                    company_id: companyId
                },
                include: [{
                    association: CompanyStatus.DefaultStatus,
                    attributes: ['id', 'name', 'type', 'hex_color']
                }]
            });

            if (!companyStatus.length > 0) {
                const defaultStatus = await DefaultStatus.findAll();
                
                await CompanyStatus.bulkCreate(defaultStatus.map(status => ({
                    name: status.name,
                    hex_color: status.hex_color,
                    company_id: companyId,
                    created_by: req.current_user.id,
                    default_status_id: status.id,
                    type: status.type
                })));
                const createdCompanyStatus = await CompanyStatus.findAll({
                    attributes: ['id', 'name', 'type', 'hex_color', 'company_id', 'default_status_id'],
                    include: [{
                        association: CompanyStatus.DefaultStatus,
                        attributes: ['id', 'name', 'type', 'hex_color']
                    }],
                    where: {
                        company_id: companyId
                    },
                });
                return res.status(200).send({ status: createdCompanyStatus });
            }
            return res.status(200).send({ status: companyStatus });
        } catch (error) {
            console.error('Erro ao buscar status:', error);
            return res.status(500).send({ error: error.message });
        }
    },

    updateStatus: async (req, res) => {
        let transaction;
        try {
            const { status: statusList } = req.body;
            const companyId = req.current_company.id;
            const userId = req.current_user.id;

            if (!statusList || !Array.isArray(statusList)) {
                return res.status(400).send({ message: 'Lista de status é obrigatória' });
            }

            const currentStatus = await CompanyStatus.findAll({
                where: {
                    company_id: companyId
                },
                include: [{
                    association: CompanyStatus.DefaultStatus,
                    attributes: ['id', 'name', 'type', 'hex_color']
                }]
            });

            let promisesUpdate = [];
            let promisesCreate = [];
            let promisesDelete = [];

            
            const frontendStatusIds = statusList.map(item => item.id).filter(id => id);

            for (const statusItem of statusList) {
                const currentStatusItem = currentStatus.find(s => s.id === statusItem.id);
                if (currentStatusItem) {
                    promisesUpdate.push(CompanyStatus.update({
                        name: statusItem.name,
                        hex_color: statusItem.hex_color,
                    }, { where: { id: statusItem.id } }));
                } else {
                    promisesCreate.push(CompanyStatus.create({
                        name: statusItem.name,
                        hex_color: statusItem.hex_color,
                        company_id: companyId,
                        type: 'CUSTOM',
                        created_by: userId
                    }));
                }

                if (statusItem.default_status_id === null) {
                    promisesDelete.push(
                        CompanyStatus.destroy({
                            where: { id: statusToRemove.id }
                        })
                    );
                }
            }

            await Promise.all([...promisesUpdate, ...promisesCreate, ...promisesDelete]);
            return res.status(200).send({ message: 'Status atualizados com sucesso' });
        } catch (error) {
            console.error('Erro ao atualizar status:', error);
            return res.status(500).send({ error: error.message });
        }
    }


}

module.exports = StatusController;