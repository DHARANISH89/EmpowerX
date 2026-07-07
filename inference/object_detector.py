from __future__ import annotations

from ultralytics import YOLO


class ObjectDetector:
    def __init__(self, model_path: str = "yolov8n.pt", confidence_threshold: float = 0.5):
        self.model = YOLO(model_path)
        self.confidence_threshold = confidence_threshold

    def detect(self, frame):
        """
        frame: numpy array (BGR, from cv2 or decoded upload)
        returns: list of dicts with label, confidence, bbox, and position
        """
        if frame is None:
            return []

        results = self.model(frame, verbose=False)
        detections = []
        frame_h, frame_w = frame.shape[:2]

        for result in results:
            for box in result.boxes:
                confidence = float(box.conf[0])
                if confidence < self.confidence_threshold:
                    continue

                cls_id = int(box.cls[0])
                label = self.model.names[cls_id]
                x1, y1, x2, y2 = box.xyxy[0].tolist()

                detections.append(
                    {
                        "label": label,
                        "confidence": round(confidence, 3),
                        "bbox": {
                            "x1": round(x1),
                            "y1": round(y1),
                            "x2": round(x2),
                            "y2": round(y2),
                        },
                        "position": self._describe_position(
                            x1, y1, x2, y2, frame_w, frame_h
                        ),
                    }
                )

        return detections

    def _describe_position(self, x1, y1, x2, y2, frame_w, frame_h):
        center_x = (x1 + x2) / 2
        if center_x < frame_w / 3:
            h_pos = "left"
        elif center_x < 2 * frame_w / 3:
            h_pos = "center"
        else:
            h_pos = "right"

        ratio = ((x2 - x1) * (y2 - y1)) / (frame_w * frame_h)
        if ratio > 0.3:
            distance = "very close"
        elif ratio > 0.1:
            distance = "nearby"
        else:
            distance = "in the distance"

        return f"{h_pos}, {distance}"
