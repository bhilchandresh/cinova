import express from 'express';
import {
  getVideoDetails,
  listRoomVideos,
  streamVideo,
  updateVideoDuration,
  uploadRoomVideo,
} from '../controllers/videoController.js';
import { protect } from '../middleware/authMiddleware.js';
import { videoUpload } from '../middleware/uploadMiddleware.js';

const router = express.Router();

const handleVideoMulter = (req, res, next) => {
  videoUpload.single('video')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          success: false,
          message: 'Video file exceeds the maximum allowed size limit.',
        });
      }
      return res.status(400).json({
        success: false,
        message: err.message || 'Invalid video file upload.',
      });
    }
    return next();
  });
};

router.post('/rooms/:roomId/videos', protect, handleVideoMulter, uploadRoomVideo);
router.get('/rooms/:roomId/videos', protect, listRoomVideos);
router.get('/videos/:videoId', protect, getVideoDetails);
router.patch('/videos/:videoId/duration', protect, updateVideoDuration);
router.get('/videos/:videoId/stream', protect, streamVideo);

export default router;
