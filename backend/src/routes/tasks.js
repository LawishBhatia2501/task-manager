const router = require('express').Router();
const { body, param, query } = require('express-validator');
const tasks = require('../services/TaskService');
const { authenticateToken } = require('../middleware/auth');
const { validateRequest } = require('../middleware/validation');

router.use(authenticateToken);
const taskId = param('taskId').isMongoId().withMessage('Invalid task ID');
const assignee = () =>
  body('assigneeId')
    .if((value) => value !== null)
    .isMongoId()
    .withMessage('Invalid assignee ID');
const details = [
  body('title').isString().trim().notEmpty().withMessage('Enter a task title'),
  body('description').optional().isString().trim(),
  body('dueDate')
    .optional({ checkFalsy: true })
    .isISO8601({ strict: true })
    .withMessage('Enter a valid due date'),
  body('priority').isIn(['Low', 'Medium', 'High']).withMessage('Invalid priority'),
  assignee().optional(),
];
const handle = (fn) => (req, res, next) => fn(req, res).catch(next);

router.get(
  '/',
  validateRequest([query('projectId').optional().isMongoId()]),
  handle(async (req, res) => {
    res.json({ tasks: await tasks.list(req.user.id, req.query.projectId) });
  })
);
router.post(
  '/',
  validateRequest([...details, body('projectId').isMongoId()]),
  handle(async (req, res) => {
    res.status(201).json({ task: await tasks.create(req.body, req.user.id) });
  })
);
router.put(
  '/:taskId',
  validateRequest([taskId, ...details]),
  handle(async (req, res) => {
    res.json({ task: await tasks.edit(req.params.taskId, req.body, req.user.id) });
  })
);
router.put(
  '/:taskId/assign',
  validateRequest([taskId, assignee()]),
  handle(async (req, res) => {
    res.json({ task: await tasks.assign(req.params.taskId, req.body.assigneeId, req.user.id) });
  })
);
router.put(
  '/:taskId/status',
  validateRequest([taskId, body('status').isIn(['To Do', 'In Progress', 'Done'])]),
  handle(async (req, res) => {
    res.json({ task: await tasks.status(req.params.taskId, req.body.status, req.user.id) });
  })
);
router.delete(
  '/:taskId',
  validateRequest([taskId]),
  handle(async (req, res) => {
    await tasks.remove(req.params.taskId, req.user.id);
    res.json({ message: 'Task deleted successfully' });
  })
);
module.exports = router;
