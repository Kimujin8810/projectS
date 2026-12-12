import base64
import json
from datetime import datetime

from google.api_core.datetime_helpers import DatetimeWithNanoseconds, to_rfc3339
from google.cloud.firestore_v1 import DocumentReference, DocumentSnapshot, Query


def _encode_cursor(snapshot: DocumentSnapshot, scope_key: str) -> str:
    # ページを取得した時点の並び順を保存する。次のリクエストで末尾の文書を再取得しない。
    updated_at = snapshot.get("updatedAt")
    timestamp = (
        updated_at.rfc3339()
        if isinstance(updated_at, DatetimeWithNanoseconds)
        else to_rfc3339(updated_at, ignore_zone=False)
    )
    payload = {"v": 1, "scope": scope_key, "updatedAt": timestamp, "id": snapshot.id}
    encoded = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return base64.urlsafe_b64encode(encoded).decode("ascii")


def decode_cursor(cursor: str, *, scope_key: str) -> tuple[datetime, str]:
    # フロントから返されたカーソルを検証する。古いIDだけの形式は先頭ページから取り直す。
    if not isinstance(cursor, str) or not 0 < len(cursor) <= 4096:
        raise ValueError("Invalid cursor. Request the first page again.")

    try:
        raw = base64.b64decode(cursor, altchars=b"-_", validate=True)
        payload = json.loads(raw)
        if (
            not isinstance(payload, dict)
            or payload.get("v") != 1
            or payload.get("scope") != scope_key
        ):
            raise ValueError("cursor version or scope mismatch")

        timestamp = payload.get("updatedAt")
        document_id = payload.get("id")
        if (
            not isinstance(timestamp, str)
            or not isinstance(document_id, str)
            or not document_id
            or "/" in document_id
        ):
            raise ValueError("invalid cursor fields")

        return DatetimeWithNanoseconds.from_rfc3339(timestamp), document_id
    except (ValueError, TypeError, RecursionError) as exc:
        raise ValueError("Invalid cursor. Request the first page again.") from exc


def read_page(
    query: Query,
    *,
    page_size: int,
    after: dict[str, datetime | DocumentReference] | None,
    scope_key: str,
) -> tuple[list[DocumentSnapshot], str | None]:
    # 前ページの更新日時と文書IDの組から、続きの位置を指定する。
    if after is not None:
        query = query.start_after(after)

    # 次のページの有無を判定するため、画面に返す件数より1件多く読む。
    snapshots = list(query.limit(page_size + 1).stream())
    page = snapshots[:page_size]
    next_cursor = _encode_cursor(page[-1], scope_key) if len(snapshots) > page_size else None
    return page, next_cursor


def count_documents(query: Query) -> int:
    # 同じ絞り込みの件数を Firestore の集計で求める。
    result = query.count(alias="total").get()
    return int(result[0][0].value)
