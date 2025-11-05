const express = require('express');
const router = express.Router();

// Rota home básica
router.get('/', (req, res) => {
  res.send({ message: 'API funcionando!' });
});

module.exports = router;