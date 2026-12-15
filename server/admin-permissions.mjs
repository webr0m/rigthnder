export const ADMIN_ROLES = ['owner', 'support', 'analyst'];
const grants = {
  owner: [
    'summary',
    'live',
    'users',
    'conversations',
    'reports',
    'evidence',
    'audit',
    'deleteUsers',
    'photos',
  ],
  support: ['summary', 'live', 'users', 'conversations', 'reports', 'evidence', 'photos'],
  analyst: ['summary'],
};
export const adminPermissions = (role) => [...(grants[role] || [])];
export function adminRole(db, id) {
  return (
    db.prepare('SELECT role FROM admin_permissions WHERE admin_id=?').get(id)?.role || 'analyst'
  );
}
export const canAdmin = (req, permission) => adminPermissions(req.admin.role).includes(permission);
export function requireAdminPermission(permission) {
  return (req, res, next) => {
    if (!canAdmin(req, permission))
      return res
        .status(403)
        .json({ error: 'Tu función administrativa no permite esta operación.' });
    next();
  };
}
