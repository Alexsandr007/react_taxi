const roleCheck = (requiredRole) => {
  return (req, res, next) => {
    if (req.user.role !== requiredRole) {
      return res.status(403).json({
        status: 'error',
        message: `Требуется роль: ${requiredRole}. Ваша роль: ${req.user.role}`
      });
    }
    next();
  };
};

module.exports = roleCheck;