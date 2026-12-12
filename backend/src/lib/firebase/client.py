import os
from functools import cache

from google.cloud import firestore


@cache
def get_db() -> firestore.Client:
    # ProjectS の接続先を環境変数から読み、クライアントをプロセス内で再利用する。
    project_id = os.getenv("FIREBASE_PROJECT_ID", "").strip()
    if not project_id:
        raise RuntimeError("Set FIREBASE_PROJECT_ID before connecting to Firestore.")

    # demo プロジェクトではエミュレータの接続先を必須にする。
    # FIRESTORE_EMULATOR_HOST は Python の Firestore SDK が読み取る。
    if project_id.startswith("demo-") and not os.getenv("FIRESTORE_EMULATOR_HOST"):
        raise RuntimeError("Set FIRESTORE_EMULATOR_HOST for a demo Firebase project.")

    return firestore.Client(project=project_id)
