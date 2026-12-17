function sendSuccess(res, data, statusCode = 200, meta = undefined) {
  const payload = {
    success: true,
    data,
    timestamp: new Date().toISOString(),
  };
  if (meta) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
}

function sendNotImplemented(res, featureName, targetPhase) {
  return res.status(501).json({
    success: false,
    errorCode: 'NOT_IMPLEMENTED_YET',
    message: `${featureName} is scheduled for ${targetPhase}.`,
    timestamp: new Date().toISOString(),
  });
}

module.exports = {
  sendSuccess,
  sendNotImplemented,
};
