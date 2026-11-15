// Posture model (fast-tflite). The pose model itself now runs natively inside react-native-mediapipe.
export const POSTURE_MODEL_ASSET = require('../../assets/models/posture_eval.tflite');

// Lives in android/app/src/main/assets/ (placed there by apply.ps1)
export const POSE_TASK_FILE = 'pose_landmarker_lite.task';

export const TARGET_FPS = 20;
export const MIN_VISIBILITY = 0.5;   // MediaPipe landmark visibility threshold
export const SMOOTHING_ALPHA = 0.55; // landmark smoothing (1 = none, lower = smoother)
export const MIN_REP_MS = 600;       // ignore "reps" faster than this (jitter guard)
