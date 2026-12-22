const { visibleTasks } = require('./TaskService');

class DashboardService {
  async getDashboardMetrics(userId) {
    const tasks = await visibleTasks(userId);
    const totalTasks = tasks.length;
    const tasksByStatus = this.groupByStatus(tasks);
    const tasksByAssignee = this.groupByAssignee(tasks);
    const overdueTasks = this.calculateOverdueTasks(tasks);

    return {
      totalTasks,
      tasksByStatus,
      tasksByAssignee,
      overdueTasks,
    };
  }

  calculateOverdueTasks(tasks) {
    return tasks.filter((task) => task.isOverdue()).length;
  }

  groupByStatus(tasks) {
    const statusCounts = {
      'To Do': 0,
      'In Progress': 0,
      Done: 0,
    };

    tasks.forEach((task) => {
      if (statusCounts.hasOwnProperty(task.status)) {
        statusCounts[task.status]++;
      }
    });

    return statusCounts;
  }

  groupByAssignee(tasks) {
    const assigneeCounts = {};

    tasks.forEach((task) => {
      if (task.assigneeId) {
        const assigneeId = task.assigneeId._id.toString();
        const assigneeName = task.assigneeId.name;

        if (!assigneeCounts[assigneeId]) {
          assigneeCounts[assigneeId] = {
            name: assigneeName,
            count: 0,
          };
        }
        assigneeCounts[assigneeId].count++;
      } else {
        if (!assigneeCounts['unassigned']) {
          assigneeCounts['unassigned'] = {
            name: 'Unassigned',
            count: 0,
          };
        }
        assigneeCounts['unassigned'].count++;
      }
    });

    return assigneeCounts;
  }
}

module.exports = new DashboardService();
