from __future__ import annotations

from faster_whisper import WhisperModel


class SpeechRecognizer:
    def __init__(
        self,
        model_size: str = "base",
        device: str = "cpu",
        compute_type: str = "int8",
    ):
        self.model = WhisperModel(
            model_size,
            device=device,
            compute_type=compute_type,
        )

    def transcribe(self, audio_path: str):
        segments, info = self.model.transcribe(audio_path, beam_size=5)
        text = " ".join(segment.text.strip() for segment in segments if segment.text)

        return {
            "text": text.strip(),
            "language": info.language,
            "language_probability": round(info.language_probability, 3),
        }
