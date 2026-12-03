export const isSessionInvalidation = (error) => {
  const status = Number(error?.response?.status || error?.status || 0);
  const code = String(error?.response?.data?.code || error?.code || '').toUpperCase();
  return status === 401 && ['TOKEN_EXPIRED', 'JWT_EXPIRED', 'INVALID_TOKEN', 'AUTH_TOKEN_INVALID', 'SESSION_REVOKED'].includes(code);
};
