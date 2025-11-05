const { User, Company } = require('../../../models');


const RolesController = {
    getRoles: async (req, res) => {
        try {

            const companyId = req.current_company.id;

            const user = await User.findOne({ where: { companyId, id: req.current_user.id, role: 1 } });

            if(!user) {
                return res.status(200).send([]);
            }

            const company = await Company.findOne({ where: { id: process.env.PETLIVE_ID } });

            if(!company) {
                return res.status(200).send([]);
            }

            const roles = [
                {
                    id: 1,
                    name: 'Administrador Petlive',
                    is_admin: true
                }
            ]

            res.status(200).send({ roles });
        }
        catch (error) {
            res.status(500).send({ error: error.message });
        }
    }
}

module.exports = RolesController;