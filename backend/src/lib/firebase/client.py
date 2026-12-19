import os
import logging
from functools import cache

import google.auth
from google.cloud import firestore

logger = logging.getLogger("uvicorn.error")


@cache
def get_db() -> firestore.Client:
    project_id = os.getenv("FIREBASE_PROJECT_ID", "").strip()
    emulator_host = os.getenv("FIRESTORE_EMULATOR_HOST")

    if not project_id:
        raise RuntimeError("FIREBASE_PROJECT_ID is required")

    if project_id.startswith("demo-") and not emulator_host:
        raise RuntimeError("FIRESTORE_EMULATOR_HOST is required")

    if emulator_host:
        logger.info("Firestore emulator enabled")
        return firestore.Client(project=project_id)

    credentials, adc_project = google.auth.default(
        scopes=["https://www.googleapis.com/auth/cloud-platform"]
    )

    logger.info("Target project: %s", project_id)
    logger.info("ADC project: %s", adc_project)
    logger.info(
        "Service account: %s",
        getattr(credentials, "service_account_email", "unknown"),
    )

    return firestore.Client(
        project=project_id,
        credentials=credentials,
    )