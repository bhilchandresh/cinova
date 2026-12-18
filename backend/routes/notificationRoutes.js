import express from 'express';
import {
  clearRead,
  getUnreadCount,
  listNotifications,
  markAllAsRead,
  markAsRead,
  removeNotification,
} from '../controllers/notificationController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', listNotifications);
router.get('/unread-count', getUnreadCount);
router.patch('/read-all', markAllAsRead);
router.patch('/:notificationId/read', markAsRead);
router.delete('/clear-read', clearRead);
router.delete('/:notificationId', removeNotification);

export default router;
