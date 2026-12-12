from hashlib import sha256
from typing import Any, Literal, TypedDict

from google.cloud import firestore
from google.cloud.firestore_v1 import DocumentReference, Query, Transaction
from google.cloud.firestore_v1.base_query import FieldFilter

from ..client import get_db
from ..errors import DocumentNotFoundError, RevisionConflictError
from ..operations.documents import (
    create_document,
    delete_document,
    read_document,
    update_document,
)
from ..operations.queries import count_documents, decode_cursor, read_page

Scope = Literal["mine", "public"]
Visibility = Literal["private", "public"]

# 一覧のカードで使う項目だけを Firestore から取得する。
SUMMARY_FIELDS = (
    "title", "description", "visibility", "updatedAt", "revision", "version",
    "thumbnailSpec",
)
MAX_PAGE_SIZE = 100


class DocumentPage(TypedDict):
    items: list[dict[str, Any]]
    nextCursor: str | None


def metadata_changes(
    *,
    title: str | None,
    description: str | None,
    visibility: Visibility | None = None,
) -> dict[str, Any]:
    # PATCH では None を「項目の指定なし」と扱う。空文字の説明は保存できる。
    changes: dict[str, Any] = {}
    if title is not None:
        if not title.strip():
            raise ValueError("title must not be blank")
        changes["title"] = title
    if description is not None:
        changes["description"] = description
    if visibility is not None:
        if visibility not in ("private", "public"):
            raise ValueError("visibility must be private or public")
        changes["visibility"] = visibility
    return changes


def _require_uid(uid: str) -> None:
    # mine と public の両方で、FastAPI が検証したトークンから得たUIDを受け取る。
    if not isinstance(uid, str) or not uid.strip():
        raise ValueError("user UID must not be blank")


class OwnedDocuments:
    # 保存先のコレクション名と、モジュールの版を更新する条件を受け取る。
    def __init__(self, collection_name: str, *, version_fields: tuple[str, ...] = ()):
        self._collection_name = collection_name
        self._version_fields = version_fields

    def _reference(self, document_id: str) -> DocumentReference:
        # 一覧から受け取った単一の文書IDで、直下のパスを組み立てる。
        if not document_id or "/" in document_id:
            raise ValueError("document ID must be a single Firestore document ID")
        return get_db().collection(self._collection_name).document(document_id)

    def create(self, *, owner_uid: str, fields: dict[str, Any]) -> str:
        _require_uid(owner_uid)
        # 所有者と初期値は共通層で確定する。日時は Firestore の書き込み時刻を使う。
        document = {
            **fields,
            "ownerUid": owner_uid,
            "visibility": "private",
            "revision": 1,
            "createdAt": firestore.SERVER_TIMESTAMP,
            "updatedAt": firestore.SERVER_TIMESTAMP,
        }
        if self._version_fields:
            document["version"] = 1
        return create_document(get_db().collection(self._collection_name), document)

    def get(self, document_id: str) -> dict[str, Any] | None:
        # 既存のDB内部向け取得。文書のキーを API で使う id として返す。
        snapshot = read_document(self._reference(document_id))
        document = snapshot.to_dict()
        if document is None:
            return None
        return {**document, "id": snapshot.id}

    def get_visible(self, document_id: str, *, requester_uid: str) -> dict[str, Any] | None:
        _require_uid(requester_uid)
        document = self.get(document_id)
        # 本人の文書か、公開された文書を取得できる。
        # 見えない文書は、存在しない文書と同じ None にして呼び出し元へ返す。
        if document is None:
            return None
        if document.get("ownerUid") == requester_uid or document.get("visibility") == "public":
            return document
        return None

    def _scoped_query(self, requester_uid: str, scope: Scope) -> tuple[Query, str, str]:
        _require_uid(requester_uid)
        # 同じ条件を一覧と件数取得に使う。mine は公開状態に関係なく本人の文書を含む。
        if scope == "mine":
            field, value = "ownerUid", requester_uid
        elif scope == "public":
            field, value = "visibility", "public"
        else:
            raise ValueError("scope must be mine or public")
        collection = get_db().collection(self._collection_name)
        return collection.where(filter=FieldFilter(field, "==", value)), field, value

    def list_page(
        self,
        *,
        requester_uid: str,
        scope: Scope,
        page_size: int,
        cursor: str | None,
    ) -> DocumentPage:
        if type(page_size) is not int or not 1 <= page_size <= MAX_PAGE_SIZE:
            raise ValueError(f"page_size must be between 1 and {MAX_PAGE_SIZE}")

        query, field, value = self._scoped_query(requester_uid, scope)

        # カーソルは対象コレクションと一覧条件の組に紐づける。
        # 権限の判定は検証済みUIDと Firestore のクエリで行う。
        scope_key = sha256(f"{self._collection_name}/{field}/{value}".encode("utf-8")).hexdigest()
        after = None
        if cursor is not None:
            updated_at, document_id = decode_cursor(cursor, scope_key=scope_key)
            # DocumentReference を組み立てるだけなので、末尾文書が更新・削除されても境界は変わらない。
            after = {"updatedAt": updated_at, "__name__": self._reference(document_id)}

        # 最新順で並べ、同じ更新日時の文書はIDの降順で安定してページ分けする。
        query = (
            query.order_by("updatedAt", direction=Query.DESCENDING)
            .order_by("__name__", direction=Query.DESCENDING)
            .select(SUMMARY_FIELDS)
        )
        snapshots, next_cursor = read_page(
            query, page_size=page_size, after=after, scope_key=scope_key
        )
        items = [{**snapshot.to_dict(), "id": snapshot.id} for snapshot in snapshots]
        return {"items": items, "nextCursor": next_cursor}

    def count(self, *, requester_uid: str, scope: Scope) -> int:
        # 一覧と同じ条件の全件数。ページサイズやカーソルの影響は受けない。
        query, _, _ = self._scoped_query(requester_uid, scope)
        return count_documents(query)

    def update(
        self,
        document_id: str,
        *,
        requester_uid: str,
        expected_revision: int,
        changes: dict[str, Any],
    ) -> dict[str, str | int]:
        _require_uid(requester_uid)
        if type(expected_revision) is not int or expected_revision < 1:
            raise ValueError("expected_revision must be a positive integer")
        if not changes:
            raise ValueError("At least one field must be supplied to update a document.")

        reference = self._reference(document_id)

        @firestore.transactional
        def commit(transaction: Transaction) -> dict[str, str | int]:
            # 同じトランザクションで所有者と更新番号を読み、上書き条件を確認する。
            current = self._read_owned(reference, requester_uid, transaction)
            revision = current["revision"]
            if revision != expected_revision:
                raise RevisionConflictError(revision)

            # updatedAt はDBで更新し、PATCH の成功応答は ID・更新番号（モジュールは版も）に絞る。
            patch = {**changes, "revision": revision + 1, "updatedAt": firestore.SERVER_TIMESTAMP}
            result: dict[str, str | int] = {"id": reference.id, "revision": revision + 1}
            if self._version_fields:
                # モジュールの版は graph / interface の値が変わったときに増やす。
                # タイトル・説明・公開範囲の変更でも revision は進む。
                version = current["version"]
                if any(key in changes and changes[key] != current.get(key) for key in self._version_fields):
                    version += 1
                    patch["version"] = version
                result["version"] = version

            update_document(reference, patch, transaction=transaction)
            return result

        # SDKが競合時に読み取りから再試行するため、毎回現在の revision を検査できる。
        return commit(get_db().transaction())

    def delete(self, document_id: str, *, requester_uid: str) -> None:
        _require_uid(requester_uid)
        reference = self._reference(document_id)

        @firestore.transactional
        def commit(transaction: Transaction) -> None:
            # 削除直前の文書を読み、所有者が一致する場合だけ削除する。
            self._read_owned(reference, requester_uid, transaction)
            delete_document(reference, transaction=transaction)

        commit(get_db().transaction())

    @staticmethod
    def _read_owned(
        reference: DocumentReference,
        requester_uid: str,
        transaction: Transaction,
    ) -> dict[str, Any]:
        # 公開状態にかかわらず、更新と削除は所有者の操作に限定する。
        current = read_document(reference, transaction=transaction).to_dict()
        if current is None or current.get("ownerUid") != requester_uid:
            raise DocumentNotFoundError("Document not found.")
        return current
