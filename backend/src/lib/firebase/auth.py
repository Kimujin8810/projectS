"""Firebase ID token verification for user-owned API routes."""

import os
import logging
from functools import cache
from typing import Annotated

import firebase_admin
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth, get_app, initialize_app
from google.auth.exceptions import DefaultCredentialsError, TransportError

_bearer = HTTPBearer(auto_error=False)
_logger = logging.getLogger("uvicorn.error")


@cache
def _firebase_app(project_id: str, name: str = "[DEFAULT]"):
    project_id = project_id.strip()
    if not project_id:
        raise RuntimeError("FIREBASE_PROJECT_ID is required")
    try:
        return get_app(name)
    except ValueError:
        return initialize_app(options={"projectId": project_id}, name=name)


def get_current_uid(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)],
) -> str:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(status_code=401, detail="Authentication required", headers={"WWW-Authenticate": "Bearer"})
    project_ids = [os.getenv("FIREBASE_PROJECT_ID", "").strip()]
    google_project_id = os.getenv("GOOGLE_FIREBASE_PROJECT_ID", "").strip()
    if google_project_id and google_project_id not in project_ids:
        project_ids.append(google_project_id)

    claims = None
    certificate_error = False
    for index, project_id in enumerate(project_ids):
        if not project_id:
            continue
        try:
            app = _firebase_app(project_id, "[DEFAULT]" if index == 0 else "google-login")
            claims = auth.verify_id_token(credentials.credentials, app=app)
            break
        except DefaultCredentialsError:
            _logger.error("Firebase Admin credentials are not configured")
            raise HTTPException(
                status_code=503,
                detail="Firebase Admin credentials are not configured",
            ) from None
        except (auth.CertificateFetchError, TransportError):
            certificate_error = True
            _logger.error("Firebase token certificate lookup failed for project_id=%s", project_id)
        except (auth.InvalidIdTokenError, auth.ExpiredIdTokenError, ValueError, firebase_admin.exceptions.FirebaseError) as exc:
            _logger.warning("Firebase ID token rejected for project_id=%s reason=%s", project_id, type(exc).__name__)
            continue

    if claims is None and certificate_error:
        raise HTTPException(status_code=503, detail="Firebase authentication is temporarily unavailable") from None
    if claims is None:
        raise HTTPException(status_code=401, detail="Invalid Firebase ID token", headers={"WWW-Authenticate": "Bearer"}) from None

    if claims.get("firebase", {}).get("sign_in_provider") != "google.com":
        raise HTTPException(status_code=403, detail="Google sign-in is required")
    uid = claims.get("uid")
    if not isinstance(uid, str) or not uid:
        raise HTTPException(status_code=401, detail="Invalid Firebase ID token", headers={"WWW-Authenticate": "Bearer"})
    return uid


CurrentUid = Annotated[str, Depends(get_current_uid)]
