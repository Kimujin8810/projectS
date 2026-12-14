# ProjectS の Firestore 保存処理

ワークスペースは `workspaces/{workspaceId}`、自作モジュールは `modules/{moduleId}` に保存します。文書IDは Firestore SDK が生成し、各文書の `ownerUid` に検証済みのユーザーUIDを保存します。既存の文書パスと保存項目を使います。

## 階層と担当

```text
backend/src/lib/firebase/
  __init__.py
  client.py                     接続設定とクライアントの再利用
  errors.py                     404 と 409 に対応する例外
  operations/
    __init__.py
    documents.py                1文書の作成・読込・更新・削除
    queries.py                  1ページの取得と件数集計
  core/
    __init__.py
    owned_documents.py          所有者・公開範囲・初期値・revision の共通処理
  workspace_repository.py       ワークスペースの保存項目と呼び出し口
  module_repository.py          モジュールの保存項目と呼び出し口
firestore.indexes.json           所有者別・公開一覧の複合インデックス
```

FastAPI は対象のリポジトリを呼び出します。各リポジトリが対象固有の項目を組み立て、共通層が公開範囲や更新番号を確認し、基本操作が Firestore SDK を呼びます。

## FastAPI 担当者向けの関数

| 操作 | ワークスペース | 自作モジュール | 戻り値 |
| --- | --- | --- | --- |
| 新規作成 | `create_workspace()` | `create_module()` | 自動生成した文書ID |
| 詳細取得 | `get_workspace_for_user()` | `get_module_for_user()` | `id` 付きの辞書。存在しない文書と他人の非公開文書は `None` |
| 一覧 | `list_workspaces()` | `list_modules()` | `items` と `nextCursor`。最後のページなら `nextCursor` は `None` |
| 件数 | `count_workspaces()` | `count_modules()` | 一覧と同じ条件に一致する全件数 |
| 部分更新 | `update_workspace()` | `update_module()` | `id` と新しい `revision`。モジュールは `version` も返す。`updatedAt` はGETで取得 |
| 削除 | `delete_workspace()` | `delete_module()` | 所有者の文書を物理削除し、成功時は `None` |

作成時は、ワークスペースに `title`、`graph`、`layout`、`owner_uid` を渡します。モジュールは `layout` の代わりに、外部の入出力・設定を定める `interface` を渡します。どちらも空の `description` を既定とし、`visibility="private"`、`revision=1`、サーバー時刻を保存します。モジュールの `version` は1から始まります。

一覧・件数では、`mine` と `public` のどちらでも検証済みユーザーの `requester_uid` を渡します。`scope="mine"` は本人の文書、`scope="public"` はログインした利用者に見せる公開文書を取得します。一覧は更新日時の降順で、同じ時刻ならIDの降順です。概要には選択に使う `id`、`title` などが入り、`graph`、`layout`、`interface` は詳細取得の結果に入ります。1ページは既定20件、指定範囲は1〜100件です。次のページでは `nextCursor` を加工せずに同じ一覧の `cursor` に渡します。カーソルは前ページ末尾の取得時点の更新日時とIDを保持するため、その文書が更新・削除されても続きの境界が動きません。別の一覧のカーソルや旧版のIDだけのカーソルは無効なので、最初のページを取り直します。件数は画面で必要になったときに集計できます。

部分更新では指定した項目を置き換えます。たとえば `graph` を渡した場合はグラフ全体が更新対象です。更新と削除は所有者に限定します。更新時の所有者・`revision` の確認と書き込みは同じトランザクションで行います。モジュールの `version` は `graph` または `interface` の内容が変わったときに進み、`revision` は更新ごとに進みます。`updatedAt` は Firestore にサーバー時刻で保存し、一覧・詳細取得に含めます。PATCH の成功応答は、ワークスペースでは `{ "id": "...", "revision": 2 }`、モジュールでは `{ "id": "...", "revision": 2, "version": 1 }` です。

### 呼び出し例

```python
from lib.firebase.workspace_repository import (
    create_workspace,
    get_workspace_for_user,
    list_workspaces,
    update_workspace,
)

# 下の変数には、FastAPI で検証したデータと Firebase ID トークンのUIDを渡す。
workspace_id = create_workspace(title, graph, layout, owner_uid=verified_uid)

# 一覧の items にある id が、選択時に詳細APIへ送るワークスペースID。
page = list_workspaces(requester_uid=verified_uid, scope="mine", page_size=20)
workspace = get_workspace_for_user(workspace_id, requester_uid=verified_uid)

# expected_revision には画面が読み込んだ時点の revision を使う。
if workspace is not None:
    result = update_workspace(
        workspace_id,
        requester_uid=verified_uid,
        expected_revision=revision_from_request,
        layout=new_layout,
    )
```

FastAPI は公開一覧・公開詳細も含め、ワークスペースとモジュールの全ルートで Firebase ID トークンを検証します。未ログインまたは検証失敗は `401` です。`owner_uid` と `requester_uid` は検証済みトークンのUIDを使います。既存の `get_workspace(id)` と `get_module(id)` はDB内部向けに残してあるため、APIの詳細取得では権限の判定を含む `get_*_for_user()` を呼びます。同期版のSDKを使うので、FastAPI のルートは同期の `def` で呼び出せます。HTTPへの変換は、認証失敗を401、詳細取得の `None` と `DocumentNotFoundError` を404、`RevisionConflictError` を409、無効な引数を422とする形にそろえられます。

モジュールの旧版を再現するための定義は、ワークスペースを保存する側で `graph.embeddedModules` に `moduleId@version` をキーとして格納します。モジュールの更新・削除が対象にするのは `modules` 内の文書です。

## 取り込むとき

同梱の `backend/src/lib/firebase/` を既存の同じパスと比較して取り込みます。既存の Firestore SDK 依存関係（`google-cloud-firestore`）を使用します。複合インデックスの定義は `firestore.indexes.json` にあり、既存の定義がある場合は4件のインデックスを統合します。クラウドの Firestore で一覧を使うときは、既存の `firebase.json` の `firestore` 設定に `"indexes": "firestore.indexes.json"` を加え、対象の開発プロジェクトにインデックスを反映します。

ローカル接続では、従来どおり `FIREBASE_PROJECT_ID=demo-projects-local`、`FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` を使います。FastAPI のルーターと認証設定は担当者が接続します。
