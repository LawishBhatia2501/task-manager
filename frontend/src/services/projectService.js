import api from '../utils/api';

const projectService = {
  getProjects: async () => (await api.get('/projects')).data,
  createProject: async (name) => {
    const response = await api.post('/projects', { name });
    return response.data;
  },

  addMember: async (projectId, userEmail) => {
    const response = await api.post(`/projects/${projectId}/members`, { userEmail });
    return response.data;
  },

  removeMember: async (projectId, userId) => {
    const response = await api.delete(`/projects/${projectId}/members/${userId}`);
    return response.data;
  },
};

export default projectService;
