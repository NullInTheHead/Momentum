import api from '../api/axios';

async function habits() {
  const rows = [];
  let page = 1;
  let result;
  do {
    result = await api.get('/habits', { params: { page, limit: 100 } });
    rows.push(...result.habits);
    page++;
  } while (page <= result.pagination.totalPages);
  return rows;
}

export const account = {
  me: () => api.get('/auth/me', { timeout: 13000 }),
  authenticate: (mode, details) => api.post('/auth/' + mode, details),
  logout: () => api.post('/auth/logout'),
  profile: (data) => api.put('/user/profile', data),
  photo: (file) => {
    const data = new FormData();
    data.append('profilePicture', file);
    return api.post('/user/profile/upload-picture', data);
  },
  close: (currentPassword) => api.delete('/user/account', { data: { currentPassword } }),
};

export const realApi = {
  habits,
  summary: () => api.get('/user/summary'),
  history: (months = 12) => api.get('/user/history/daily', { params: { months } }),
  stats: () => api.get('/user/stats/monthly'),
  detail: async (id) => (await api.get('/habits/' + id)).habit,
  create: async (data) => (await api.post('/habits', data)).habit,
  edit: (id, data) => api.put('/habits/' + id, data),
  archive: (id, status) => api.patch('/habits/' + id + '/archive', { status }),
  remove: (id) => api.delete('/habits/' + id),
  check: (id, day) => api.post('/habits/' + id + '/logs', day ? { log_date: day } : {}),
  logs: (id, page = 1) => api.get('/habits/' + id + '/logs', { params: { page, limit: 10 } }),
  undo: (id, log) => api.delete('/habits/' + id + '/logs/' + log),
  friends: async () => (await api.get('/friends')).friends,
  pod: async () => (await api.get('/friends/pod')).podMembers,
  search: async (username) => (await api.post('/friends/search', { username })).users,
  invite: (friendUsername) => api.post('/friends/request', { friendUsername }),
  requests: () => api.get('/friends/requests'),
  accept: (id) => api.post('/friends/accept/' + id),
  decline: (id) => api.delete('/friends/reject/' + id),
  unfriend: (id) => api.delete('/friends/' + id),
  shared: async () => (await api.get('/shared')).sharedHabits,
  share: (habitId, partnerId) => api.post('/shared', { habitId, partnerId }),
  revoke: (id) => api.delete('/shared/remove-buddy/' + id),
  overlaps: async (id) =>
    (await api.get('/friends/' + id + '/overlapping-habits')).overlapping_habits,
  buddy: (userHabitId, friendHabitId, friendId) =>
    api.post('/shared/create-buddy', { userHabitId, friendHabitId, friendId }),
};
