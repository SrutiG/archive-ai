import React from 'react';
import { Button } from '../design-system';
import type { useCamera } from '../hooks/useCamera';

interface CameraViewProps {
  camera: Pick<
    ReturnType<typeof useCamera>,
    'videoRef' | 'isVideoReady' | 'countdown' | 'handleVideoReady' | 'closeCamera'
  >;
  onCapture: () => void;
}

const CameraView: React.FC<CameraViewProps> = ({ camera, onCapture }) => {
  const { videoRef, isVideoReady, countdown, handleVideoReady, closeCamera } = camera;
  const isCountingDown = countdown !== null;
  const readyLabel = isVideoReady ? 'Capture' : 'Loading...';

  return (
    <div className="camera-container">
      <video ref={videoRef} autoPlay playsInline className="camera-video" onLoadedMetadata={handleVideoReady} />
      {isCountingDown && (
        <div className="countdown-overlay">
          <div className="countdown-number">{countdown}</div>
        </div>
      )}
      <div className="camera-controls">
        <Button
          type="button"
          variant="primary"
          size="medium"
          onClick={onCapture}
          className="capture-btn"
          disabled={!isVideoReady || isCountingDown}
        >
          {isCountingDown ? `Capturing in ${countdown}...` : readyLabel}
        </Button>
        <Button type="button" variant="secondary" size="medium" onClick={closeCamera} disabled={isCountingDown}>
          Cancel
        </Button>
      </div>
    </div>
  );
};

export default CameraView;
