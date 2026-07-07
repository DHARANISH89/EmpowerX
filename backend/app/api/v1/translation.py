"""
EmpowerX Backend — Translation API Route.

POST /api/v1/translation/ — Run sign language inference on a video chunk.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends

from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.common import APIResponse
from app.schemas.translation import TranslationRequest, TranslationResult
from app.services.translation_service import translation_service

router = APIRouter(prefix="/translation", tags=["Translation"])


@router.post(
    "/",
    response_model=APIResponse[TranslationResult],
    summary="Translate sign language video chunk",
)
async def translate_sign_language(
    body: TranslationRequest,
    current_user: User = Depends(get_current_user),
):
    """Accept a base64-encoded video chunk, run TFLite sign language inference,
    and return predicted text with confidence score.

    Requires authentication.
    """
    result = await translation_service.predict(
        video_chunk_b64=body.video_chunk,
        language=body.language,
    )

    return APIResponse.ok(TranslationResult(**result))
