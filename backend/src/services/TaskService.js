const Task = require('../models/Task');
const Project = require('../models/Project');
const { AuthorizationError, NotFoundError, ValidationError } = require('../middleware/errorHandler');

async function projectFor(projectId, userId, adminOnly = false) {
  const project = await Project.findById(projectId);
  if (!project) throw new NotFoundError('Project not found');
  if (!project.hasAccess(userId) || (adminOnly && !project.isAdmin(userId))) {
    throw new AuthorizationError('You do not have permission for this project');
  }
  return project;
}

async function taskFor(taskId, userId, adminOnly = true) {
  const task = await Task.findById(taskId);
  if (!task) throw new NotFoundError('Task not found');
  const project = await projectFor(task.projectId, userId, adminOnly);
  if (!project.isAdmin(userId) && !task.assigneeId?.equals(userId)) {
    throw new AuthorizationError('Only the admin or assignee can update status');
  }
  return { task, project };
}

// Personal scope includes managed projects plus assignments in current memberships.
async function visibleTasks(userId) {
  const projects = await Project.find({ $or: [{ adminId: userId }, { members: userId }] }, 'adminId');
  const managed = projects.filter((p) => p.isAdmin(userId));
  return Task.find({
    $or: [
      { projectId: { $in: managed.map((p) => p.id) } },
      { projectId: { $in: projects.map((p) => p.id) }, assigneeId: userId },
    ],
  })
    .populate('projectId', 'name')
    .populate('assigneeId', 'name email')
    .sort({ createdAt: -1 });
}

function present(task) {
  const assignee = task.assigneeId;
  return {
    id: task.id,
    _id: task.id,
    title: task.title,
    description: task.description,
    priority: task.priority,
    dueDate: task.dueDate,
    createdAt: task.createdAt,
    status: task.status,
    projectId: task.projectId._id,
    project: task.projectId,
    assignee: assignee
      ? { id: assignee.id, _id: assignee.id, name: assignee.name, email: assignee.email }
      : null,
  };
}

function assign(task, project, assigneeId) {
  if (assigneeId && !project.hasAccess(assigneeId)) {
    throw new ValidationError('Choose a member of this project');
  }
  task.assigneeId = assigneeId || undefined;
}

function setDetails(task, project, data) {
  task.title = data.title;
  task.description = data.description;
  task.priority = data.priority;
  task.dueDate = data.dueDate || undefined;
  if (data.assigneeId !== undefined) assign(task, project, data.assigneeId);
}

module.exports = {
  visibleTasks,
  async list(userId, projectId) {
    if (!projectId) return (await visibleTasks(userId)).map(present);
    await projectFor(projectId, userId);
    const tasks = await Task.find({ projectId })
      .populate('projectId', 'name')
      .populate('assigneeId', 'name email')
      .sort({ createdAt: -1 });
    return tasks.map(present);
  },
  async create(data, userId) {
    const project = await projectFor(data.projectId, userId, true);
    const task = new Task({ projectId: project.id });
    setDetails(task, project, data);
    return task.save();
  },
  async edit(id, data, userId) {
    const { task, project } = await taskFor(id, userId);
    setDetails(task, project, data);
    return task.save();
  },
  async assign(id, assigneeId, userId) {
    const { task, project } = await taskFor(id, userId);
    assign(task, project, assigneeId);
    return task.save();
  },
  async status(id, status, userId) {
    const { task, project } = await taskFor(id, userId, false);
    const filter = { _id: task.id };
    if (!project.isAdmin(userId)) filter.assigneeId = userId;
    const updated = await Task.findOneAndUpdate(filter, { status }, { new: true, runValidators: true });
    if (!updated) throw new AuthorizationError('Assignment changed. Refresh and try again.');
    return updated;
  },
  async remove(id, userId) {
    const { task } = await taskFor(id, userId);
    await task.deleteOne();
  },
};
