const Task = require('../models/Task');
const Project = require('../models/Project');
const User = require('../models/User');
const { validateNonEmptyString } = require('../utils/validation');

class ProjectService {
  async createProject(name, adminUserId) {
    if (!validateNonEmptyString(name)) {
      const error = new Error('Project name is required and cannot be empty');
      error.name = 'ValidationError';
      throw error;
    }

    const project = await Project.create({
      name,
      adminId: adminUserId,
      members: [],
    });

    return {
      id: project._id,
      name: project.name,
      adminId: project.adminId,
      members: project.members,
      createdAt: project.createdAt,
    };
  }

  async addMemberByEmail(projectId, userEmail, requestingUserId) {
    const project = await Project.findById(projectId);
    if (!project) {
      const error = new Error('Project not found');
      error.name = 'NotFoundError';
      throw error;
    }

    if (!project.isAdmin(requestingUserId)) {
      const error = new Error('Only project admin can add members');
      error.name = 'AuthorizationError';
      throw error;
    }

    const user = await User.findOne({ email: userEmail.toLowerCase() });
    if (!user) {
      const error = new Error('No account found with that email address');
      error.name = 'NotFoundError';
      throw error;
    }

    if (user._id.toString() === requestingUserId.toString()) {
      const error = new Error('You are already the admin of this project');
      error.name = 'ValidationError';
      throw error;
    }

    if (project.isMember(user._id)) {
      const error = new Error('User is already a member of this project');
      error.name = 'ValidationError';
      throw error;
    }

    const result = await Project.updateOne({ _id: projectId }, { $addToSet: { members: user._id } });
    if (!result.modifiedCount) {
      throw Object.assign(new Error('User is already a member'), { name: 'ValidationError' });
    }

    return {
      projectId: project._id,
      userId: user._id,
      name: user.name,
      email: user.email,
      role: 'Member',
    };
  }

  async removeMember(projectId, userId, requestingUserId) {
    const project = await Project.findById(projectId);
    if (!project) {
      const error = new Error('Project not found');
      error.name = 'NotFoundError';
      throw error;
    }

    if (!project.isAdmin(requestingUserId)) {
      const error = new Error('Only project admin can remove members');
      error.name = 'AuthorizationError';
      throw error;
    }

    if (!project.isMember(userId)) {
      throw Object.assign(new Error('Member not found'), { name: 'NotFoundError' });
    }
    await Project.updateOne({ _id: projectId }, { $pull: { members: userId } });
    await Task.updateMany({ projectId, assigneeId: userId }, { $unset: { assigneeId: 1 } });
  }

  async getUserProjects(userId) {
    const projects = await Project.find({ $or: [{ adminId: userId }, { members: userId }] })
      .populate('adminId members', 'name email')
      .sort({ createdAt: -1 });
    return projects.map((project) => ({
      id: project.id,
      _id: project.id,
      name: project.name,
      role: project.adminId._id.equals(userId) ? 'Admin' : 'Member',
      adminId: project.adminId.id,
      adminName: project.adminId.name,
      members: [project.adminId, ...project.members].map((m) => ({
        id: m.id,
        _id: m.id,
        name: m.name,
        email: m.email,
      })),
      createdAt: project.createdAt,
    }));
  }
}

module.exports = new ProjectService();
