from typing import Any

from google.cloud.firestore_v1 import (
    CollectionReference,
    DocumentReference,
    DocumentSnapshot,
    Transaction,
)


def create_document(collection: CollectionReference, data: dict[str, Any]) -> str:
    # IDを自動生成する参照を作り、新規文書として一度に保存する。
    reference = collection.document()
    reference.create(data)
    return reference.id


def read_document(
    reference: DocumentReference,
    *,
    transaction: Transaction | None = None,
) -> DocumentSnapshot:
    # 更新・削除の確認では、同じトランザクションを指定して読み込む。
    return reference.get(transaction=transaction)


def update_document(
    reference: DocumentReference,
    changes: dict[str, Any],
    *,
    transaction: Transaction,
) -> None:
    # 所有権と revision を確認したトランザクションに部分更新を追加する。
    transaction.update(reference, changes)


def delete_document(
    reference: DocumentReference,
    *,
    transaction: Transaction,
) -> None:
    # 所有権を確認したトランザクションに文書の削除を追加する。
    transaction.delete(reference)
