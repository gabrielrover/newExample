
const whatsappService = require('./whatsappService');
const {
    whatsapp_queue: WhatsappQueue,
    company: Company,
    sequelize
} = require('../../models');

const WhatsappQueueService = {

    processWhatsappQueue: async () => {
        try {
            const isReady = await whatsappService.isWhatsAppReady();
            if (!isReady) {
                console.log('WhatsApp não está autenticado. Aguardando autenticação...');
                return;
            }

            console.log('Iniciando processamento da fila do WhatsApp');
            
            const queueItems = await WhatsappQueue.findAll({
                attributes: ['id', 'phone_number', 'message', 'metadata', 'attempts', 'error_message', 'sent_at'],
                order: [['created_at', 'ASC']],
                where: {
                    sent_at: null,
                    metadata: {
                        ignore: false
                    }
                },
                limit: 10
            });

            if (queueItems.length === 0) {
                console.log('Fila do WhatsApp está vazia');
                return;
            }

            console.log(`Total de itens na fila para processar: ${queueItems.length}\n`);

            for (const item of queueItems) {
                try {
                    const result = await whatsappService.sendMessage(
                        item.phone_number,
                        item.message
                    );
                    await item.update({
                        sent_at: new Date(),
                        attempts: item.attempts + 1,
                        error_message: null
                    });

                    console.log(`Mensagem enviada com sucesso para ${item.phone_number}`);
                } catch (error) {
                    console.error(`Erro ao enviar mensagem para ${item.phone_number}:`, error.message);
                    
                    const newAttempts = item.attempts + 1;
                    
                    await item.update({
                        attempts: newAttempts,
                        error_message: error.message || 'Erro ao enviar mensagem'
                    });


                    if (newAttempts >= 3) {
                        console.error(`Mensagem para ${item.phone_number} excedeu tentativas máximas`);
                        await item.update({
                            error_message: `Falha após ${newAttempts} tentativas: ${error.message}`
                        });
                    }
                }
            }
           
            console.log('Fim do processamento da fila do WhatsApp');
        } catch (error) {
            if (error.code === 'EBUSY' || error.message?.includes('EBUSY') ||
                error.message?.includes('Cookies-journal') ||
                error.message?.includes('LocalAuth')) {
                console.warn('Aviso: Erro ignorado no processamento da fila (arquivos bloqueados):', error.message);
            } else {
                console.error('Erro ao processar fila do WhatsApp:', error.message || error);
            }
        }
    }
};

module.exports = WhatsappQueueService;

