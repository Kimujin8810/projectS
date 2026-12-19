import os
import logging
from functools import cache

import google.auth
from google.cloud import firestore

logger = logging.getLogger("uvicorn.error")


@cache
def get_db() -> firestore.Client:
    project_id = os.getenv("FIREBASE_PROJECT_ID", "").strip()

    if not project_id:
        raise RuntimeError("FIREBASE_PROJECT_ID is required")

    emulator_host = os.getenv("FIRESTORE_EMULATOR_HOST")

    if project_id.startswith("demo-") and not emulator_host:
        raise RuntimeError("FIRESTORE_EMULATOR_HOST is required")

    logger.info("Firestore project: %s", project_id)
    logger.info("Emulator enabled: %s", bool(emulator_host))

    if not emulator_host:
        credentials, adc_project = google.auth.default()

        logger.info("ADC project: %s", adc_project)
        logger.info("Credentials type: %s", type(credentials).__name__)
        logger.info(
            "Service account: %s",
            getattr(credentials, "service_account_email", "unknown"),
        )
        logger.info(
            "Credential file exists: %s",
            os.path.isfile(os.getenv("GOOGLE_APPLICATION_CREDENTIALS", "")),
        )

    return firestore.Client(project=project_id)