const { postCalculation } = require('../services/javaEngineClient');

function createJavaProxyHandler(internalPath) {
  return async (req, res, next) => {
    try {
      const result = await postCalculation(internalPath, req.body);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = { createJavaProxyHandler };
