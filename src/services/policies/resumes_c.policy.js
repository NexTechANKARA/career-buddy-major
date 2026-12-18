const isAdmin = (u) => u.profile === 'Admin_c';
const isOwner = (r, u) => String(r.Owner?.Id ?? r.Owner) === String(u.Id);

export const select = (record, user) => {
  if (!user) return false;
  return isAdmin(user) || isOwner(record, user);
};

export const insert = (record, user) => {
  if (!user) return false;
  return true;
};

export const update = (record, user) => {
  if (!user) return false;
  return isAdmin(user) || isOwner(record, user);
};

export const remove = (record, user) => {
  if (!user) return false;
  return isAdmin(user) || isOwner(record, user);
};
