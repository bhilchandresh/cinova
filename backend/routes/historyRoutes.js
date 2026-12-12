import express from 'express';
import {
  clearWatchHistory,
  deleteHistoryItem,
  getContinueWatching,
  getWatchHistory,
  saveWatchProgress,
} from '../controllers/historyController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getWatchHistory);
router.get('/continue-watching', getContinueWatching);
router.post('/progress', saveWatchProgress);
router.delete('/:historyId', deleteHistoryItem);
router.delete('/', clearWatchHistory);

export default router;
