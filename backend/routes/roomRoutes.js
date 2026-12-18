import express from 'express';
import {
  closeRoom,
  createRoom,
  deleteRoom,
  getRoomByInvite,
  getRoomDetails,
  inviteBuddyToRoom,
  joinRoom,
  leaveRoom,
  listMyRooms,
  removeMember,
  requestRejoin,
  reviewRejoinRequest,
  setRoomPlatformLink,
} from '../controllers/roomController.js';
import { optionalAuth, protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.get('/invite/:inviteToken', optionalAuth, getRoomByInvite);

router.use(protect);

router.post('/', createRoom);
router.get('/', listMyRooms);
router.post('/join', joinRoom);
router.get('/:roomId', getRoomDetails);
router.post('/:roomId/leave', leaveRoom);
router.post('/:roomId/close', closeRoom);
router.delete('/:roomId', deleteRoom);
router.delete('/:roomId/members/:userId', removeMember);
router.post('/:roomId/rejoin-request', requestRejoin);
router.post('/:roomId/rejoin-requests/:requestId/review', reviewRejoinRequest);
router.post('/:roomId/invite-buddy', inviteBuddyToRoom);
router.post('/:roomId/platform-link', setRoomPlatformLink);

export default router;
