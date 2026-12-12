from typing import Any

from .core.owned_documents import (
    DocumentPage,
    OwnedDocuments,
    Scope,
    Visibility,
    metadata_changes,
)

# モジュールは Firestore 最上位の modules に保存する。
# 内部のグラフまたは外部インターフェースが変わると、定義の version が進む。
_modules = OwnedDocuments("modules", version_fields=("graph", "interface"))


def create_module(
    title: str,
    graph: dict[str, Any],
    interface: dict[str, Any],
    owner_uid: str,
    *,
    description: str = "",
) -> str:
    # graph は内部処理、interface は外部のポートや設定との対応を表す。
    fields = metadata_changes(title=title, description=description)
    fields.update(graph=graph, interface=interface)
    return _modules.create(owner_uid=owner_uid, fields=fields)


def get_module(module_id: str) -> dict[str, Any] | None:
    # 既存コード向けのDB内部用。旧来どおり文書IDで1件を読む。
    return _modules.get(module_id)


def get_module_for_user(module_id: str, *, requester_uid: str) -> dict[str, Any] | None:
    # ログイン済み利用者に、本人のモジュールまたは公開モジュールを返す。
    return _modules.get_visible(module_id, requester_uid=requester_uid)


def list_modules(
    *,
    requester_uid: str,
    scope: Scope = "mine",
    page_size: int = 20,
    cursor: str | None = None,
) -> DocumentPage:
    # 概要に文書IDと定義の version を載せる。画面から詳細の取得に使える。
    return _modules.list_page(
        requester_uid=requester_uid,
        scope=scope,
        page_size=page_size,
        cursor=cursor,
    )


def count_modules(*, requester_uid: str, scope: Scope = "mine") -> int:
    # 一覧と同じ条件に当てはまる総件数を返す。
    return _modules.count(requester_uid=requester_uid, scope=scope)


def update_module(
    module_id: str,
    *,
    requester_uid: str,
    expected_revision: int,
    title: str | None = None,
    description: str | None = None,
    visibility: Visibility | None = None,
    graph: dict[str, Any] | None = None,
    interface: dict[str, Any] | None = None,
) -> dict[str, str | int]:
    # 省略された項目は維持し、指定された graph / interface は項目全体を置き換える。
    changes = metadata_changes(title=title, description=description, visibility=visibility)
    if graph is not None:
        changes["graph"] = graph
    if interface is not None:
        changes["interface"] = interface

    return _modules.update(
        module_id,
        requester_uid=requester_uid,
        expected_revision=expected_revision,
        changes=changes,
    )


def delete_module(module_id: str, *, requester_uid: str) -> None:
    # 所有者のモジュール文書を削除する。ワークスペースに保存済みの定義はその文書内にある。
    _modules.delete(module_id, requester_uid=requester_uid)
