const OwnerPetController = require('./OwnerPetController');
const { v4 } = require('uuid');
const {
    callAssertSuccess,
    callAssertError,
    createCompany,
} = require('../../utils/tests/utils');

let defaultReq;

beforeEach(async () => {
    // Criar empresa e fazer login antes de cada teste
    defaultReq = await createCompany({ initial: true });
    console.log(defaultReq);
});

describe('OwnerPetController', () => {
    describe('createOwnerPet', () => {
        test.only('deve criar um proprietário com dados válidos', async () => {
            const ownerData = {
                name: 'João Silva',
                email: `joao.${v4()}@email.com`,
                phone: '11999999999',
                document: `${v4().replace(/-/g, '').substring(0, 11)}`,
                street: 'Rua das Flores',
                number: '123',
                complement: 'Apto 45',
                neighborhood: 'Centro',
                city: 'São Paulo',
                state: 'SP',
                zipcode: '01234567'
            };

            const result = await callAssertSuccess(OwnerPetController.createOwnerPet, {
                ...defaultReq,
                body: ownerData
            });

            expect(result.message).toBe('Proprietário criado com sucesso');
            expect(result.data).toBeDefined();
            expect(result.data.name).toBe(ownerData.name);
            expect(result.data.email).toBe(ownerData.email);

            const getOwners = await callAssertSuccess(OwnerPetController.getOwnerPets, defaultReq);
            
            // console.log('getOwners');
            // console.log(getOwners);
        
        });

        test('deve retornar erro 400 para nome vazio', async () => {
            const ownerData = {
                name: '',
                email: `teste.${v4()}@email.com`,
                phone: '11999999999',
                document: `${v4().replace(/-/g, '').substring(0, 11)}`,
                street: 'Rua das Flores',
                number: '123',
                complement: 'Apto 45',
                neighborhood: 'Centro',
                city: 'São Paulo',
                state: 'SP',
                zipcode: '01234567'
            };

            await callAssertError(
                OwnerPetController.createOwnerPet,
                { ...defaultReq, body: ownerData },
                'Dados inválidos',
                400
            );
        });

        test('deve retornar erro 400 para email inválido', async () => {
            const ownerData = {
                name: 'João Silva',
                email: 'email-invalido',
                phone: '11999999999',
                document: `${v4().replace(/-/g, '').substring(0, 11)}`,
                street: 'Rua das Flores',
                number: '123',
                complement: 'Apto 45',
                neighborhood: 'Centro',
                city: 'São Paulo',
                state: 'SP',
                zipcode: '01234567'
            };

            await callAssertError(
                OwnerPetController.createOwnerPet,
                { ...defaultReq, body: ownerData },
                'Dados inválidos',
                400
            );
        });

        test('deve retornar erro 400 para telefone vazio', async () => {
            const ownerData = {
                name: 'João Silva',
                email: `teste.${v4()}@email.com`,
                phone: '',
                document: `${v4().replace(/-/g, '').substring(0, 11)}`,
                street: 'Rua das Flores',
                number: '123',
                complement: 'Apto 45',
                neighborhood: 'Centro',
                city: 'São Paulo',
                state: 'SP',
                zipcode: '01234567'
            };

            await callAssertError(
                OwnerPetController.createOwnerPet,
                { ...defaultReq, body: ownerData },
                'Dados inválidos',
                400
            );
        });

        test('deve retornar erro 400 para documento vazio', async () => {
            const ownerData = {
                name: 'João Silva',
                email: `teste.${v4()}@email.com`,
                phone: '11999999999',
                document: '',
                street: 'Rua das Flores',
                number: '123',
                complement: 'Apto 45',
                neighborhood: 'Centro',
                city: 'São Paulo',
                state: 'SP',
                zipcode: '01234567'
            };

            await callAssertError(
                OwnerPetController.createOwnerPet,
                { ...defaultReq, body: ownerData },
                'Dados inválidos',
                400
            );
        });

        test('deve retornar erro 400 para endereço incompleto', async () => {
            const ownerData = {
                name: 'João Silva',
                email: `teste.${v4()}@email.com`,
                phone: '11999999999',
                document: `${v4().replace(/-/g, '').substring(0, 11)}`,
                street: '',
                number: '123',
                complement: 'Apto 45',
                neighborhood: 'Centro',
                city: 'São Paulo',
                state: 'SP',
                zipcode: '01234567'
            };

            await callAssertError(
                OwnerPetController.createOwnerPet,
                { ...defaultReq, body: ownerData },
                'Dados inválidos',
                400
            );
        });

        test('deve retornar erro 400 para todos os campos obrigatórios vazios', async () => {
            const ownerData = {
                name: '',
                email: '',
                phone: '',
                document: '',
                street: '',
                number: '',
                complement: '',
                neighborhood: '',
                city: '',
                state: '',
                zipcode: ''
            };

            await callAssertError(
                OwnerPetController.createOwnerPet,
                { ...defaultReq, body: ownerData },
                'Dados inválidos',
                400
            );
        });
    });

    describe('getOwnerPets', () => {
        test('deve retornar lista vazia quando não há proprietários', async () => {
            const result = await callAssertSuccess(OwnerPetController.getOwnerPets, defaultReq);

            expect(result.message).toBe('Proprietários encontrados com sucesso');
            expect(result.data).toEqual([]);
            expect(result.count).toBe(0);
        });

        test('deve retornar lista de proprietários existentes', async () => {
            // Criar um proprietário primeiro
            const ownerData = {
                name: 'Maria Santos',
                email: `maria.${v4()}@email.com`,
                phone: '11888888888',
                document: `${v4().replace(/-/g, '').substring(0, 11)}`,
                street: 'Rua das Palmeiras',
                number: '456',
                complement: 'Casa 2',
                neighborhood: 'Jardim',
                city: 'Rio de Janeiro',
                state: 'RJ',
                zipcode: '20000000'
            };

            await callAssertSuccess(OwnerPetController.createOwnerPet, {
                ...defaultReq,
                body: ownerData
            });

            // Buscar todos os proprietários
            const result = await callAssertSuccess(OwnerPetController.getOwnerPets, defaultReq);

            expect(result.message).toBe('Proprietários encontrados com sucesso');
            expect(result.data).toBeDefined();
            expect(Array.isArray(result.data)).toBe(true);
            expect(result.count).toBeGreaterThan(0);
        });
    });
});