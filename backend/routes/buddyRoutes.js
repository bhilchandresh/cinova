import express from 'express';
import {
  cancelBuddyRequest,
  getBuddies,
  removeBuddy,
  respondBuddyRequest,
  respondRoomInvite,
  searchBuddies,
  sendBuddyRequest,
} from '../controllers/buddyController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.get('/', getBuddies);
router.get('/search', searchBuddies);
router.post('/request', sendBuddyRequest);
router.post('/requests/:friendshipId/respond', respondBuddyRequest);
router.delete('/requests/:friendshipId', cancelBuddyRequest);
router.post('/invites/:inviteId/respond', respondRoomInvite);
router.delete('/:buddyUserId', removeBuddy);

export default router;
