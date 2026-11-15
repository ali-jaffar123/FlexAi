import { useTensorflowModel } from 'react-native-fast-tflite';
import { POSTURE_MODEL_ASSET } from '../ml/models';

/** Only the tiny posture-score MLP runs through fast-tflite now; pose detection is native MediaPipe. */
export function usePoseEngine() {
  const posture = useTensorflowModel(POSTURE_MODEL_ASSET);
  return {
    postureModel: posture.state === 'loaded' ? posture.model : undefined,
    loading: posture.state === 'loading',
    error: posture.state === 'error' ? posture.error : undefined,
  };
}
