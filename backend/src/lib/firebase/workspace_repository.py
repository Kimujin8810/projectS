from typing import Any

from .core.owned_documents import (
    DocumentPage,
    OwnedDocuments,
    Scope,
    Visibility,
    metadata_changes,
)

# ワークスペース文書の保存先は Firestore 最上位の workspaces。
_workspaces = OwnedDocuments("workspaces")


def create_workspace(
    title: str,
    graph: dict[str, Any],
    layout: dict[str, Any],
    owner_uid: str,
    *,
    description: str = "",
) -> str:
    # ワークスペースのデータを渡し、新規作成された文書IDを受け取る。
    fields = metadata_changes(title=title, description=description)
    fields.update(graph=graph, layout=layout)
    return _workspaces.create(owner_uid=owner_uid, fields=fields)


def get_workspace(workspace_id: str) -> dict[str, Any] | None:
    # 既存コード向けのDB内部用。旧来どおり文書IDで1件を読む。
    return _workspaces.get(workspace_id)


def get_workspace_for_user(workspace_id: str, *, requester_uid: str) -> dict[str, Any] | None:
    # ログイン済み利用者に、本人の文書または公開文書を返す。
    return _workspaces.get_visible(workspace_id, requester_uid=requester_uid)


def list_workspaces(
    *,
    requester_uid: str,
    scope: Scope = "mine",
    page_size: int = 20,
    cursor: str | None = None,
) -> DocumentPage:
    # ID・タイトルなどの概要と、次ページを取得するためのカーソルを返す。
    return _workspaces.list_page(
        requester_uid=requester_uid,
        scope=scope,
        page_size=page_size,
        cursor=cursor,
    )


def count_workspaces(*, requester_uid: str, scope: Scope = "mine") -> int:
    # 一覧と同じ条件に当てはまる総件数を返す。
    return _workspaces.count(requester_uid=requester_uid, scope=scope)


def update_workspace(
    workspace_id: str,
    *,
    requester_uid: str,
    expected_revision: int,
    title: str | None = None,
    description: str | None = None,
    visibility: Visibility | None = None,
    graph: dict[str, Any] | None = None,
    layout: dict[str, Any] | None = None,
) -> dict[str, str | int]:
    # 受け取った項目だけを更新に渡す。graph と layout はそれぞれ文書内の項目全体を置き換える。
    changes = metadata_changes(title=title, description=description, visibility=visibility)
    if graph is not None:
        changes["graph"] = graph
    if layout is not None:
        changes["layout"] = layout

    return _workspaces.update(
        workspace_id,
        requester_uid=requester_uid,
        expected_revision=expected_revision,
        changes=changes,
    )


def delete_workspace(workspace_id: str, *, requester_uid: str) -> None:
    # 共通処理が所有者を確認したうえでワークスペース文書を削除する。
    _workspaces.delete(workspace_id, requester_uid=requester_uid)
