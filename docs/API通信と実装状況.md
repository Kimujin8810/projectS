# API通信の流れと実装状況

画像処理学習教材ツールのAPI通信を、API通信設計書 v0.3 と現在のコードに基づいて整理します。

## 1. 現在のAPI一覧

| メソッド | パス | 用途 | リクエスト | 応答 | 実装状況 |
|---|---|---|---|---|---|
| `GET` | `/health` | 疎通確認 | なし | `{"status":"ok"}`。認証不要 | 実装済み |
| `POST` | `/imageProcess` | 既存の単発画像処理 | Base64入りJSON | Base64入りJSON | 実装済み。旧方式 |
| `GET` | `/api/v1/operations` | 処理定義一覧 | なし。認証不要 | `200`、処理一覧 | 実装済み |
| `POST` | `/api/v1/sessions` | 画像とworkflowでセッション作成 | multipart。認証不要 | `201`、`sessionId` | 実装済み。認証なし |
| `POST` | `/api/v1/sessions/{sid}/renders` | プレビュー・本実行 | JSON。認証不要 | `200`、render IDとfiles | 実装済み。認証なし |
| `GET` | `/api/v1/sessions/{sid}/renders/{rid}/files/{fid}` | 結果画像取得 | 認証不要 | 画像バイナリ | 実装済み。認証なし |
| `DELETE` | `/api/v1/sessions/{sid}` | セッション削除 | 認証不要 | `204` | 実装済み。認証なし |
| `POST` | `/api/v1/workspaces` | workspace作成 | JSON。認証なし | `201`、workspace詳細 | 実装済み。Firestore保存 |
| `GET` | `/api/v1/workspaces?scope=mine\|public` | workspace一覧 | 認証なし | `items`と`nextCursor` | 実装済み。Firestore保存 |
| `GET` | `/api/v1/workspaces/{id}` | workspace詳細取得 | 認証なし | 詳細 | 実装済み。Firestore保存 |
| `PATCH` | `/api/v1/workspaces/{id}` | workspace更新・保存 | JSON、revision必須。認証なし | 更新後revision | 実装済み。Firestore保存 |
| `DELETE` | `/api/v1/workspaces/{id}` | workspace削除 | 認証なし | `204` | 実装済み。Firestore保存 |
| `POST` | `/api/v1/modules` | module登録 | JSON。認証なし | `201`、module詳細 | 実装済み。Firestore保存 |
| `GET` | `/api/v1/modules?scope=mine\|public` | module一覧 | 認証なし | `items`と`nextCursor` | 実装済み。Firestore保存 |
| `GET` | `/api/v1/modules/{id}` | module詳細取得 | 認証なし | 詳細 | 実装済み。Firestore保存 |
| `PATCH` | `/api/v1/modules/{id}` | module更新 | JSON、revision必須。認証なし | revisionとversion | 実装済み。Firestore保存 |
| `DELETE` | `/api/v1/modules/{id}` | module削除 | 認証なし | `204` | 実装済み。Firestore保存 |

## 2. APIごとの内容

### `GET /health`

サーバーがHTTPリクエストに応答できるかを確認します。現在は外部サービスや画像処理ライブラリの状態までは確認しません。

```json
{"status": "ok"}
```

### `POST /imageProcess`（既存API）

単発の画像処理APIです。画像をBase64にしてJSONで送り、結果画像もBase64を含むJSONで受け取ります。

```json
{
  "imageBase64": "data:image/png;base64,...",
  "processName": "binarize",
  "arguments": ["128"]
}
```

現在のfrontend API clientは引き続きこのエンドポイントを呼び出します。セッションAPIとは別経路です。

### `POST /api/v1/sessions`

画像とワークフローをmultipart/form-dataで一度だけ送ります。multipart内の`request`欄には次のJSON文字列を入れ、`inputs`の`field`で指定した名前のファイル欄を同時に送ります。

```json
{
  "workflow": {
    "schemaVersion": 1,
    "nodes": [
      {"id": "src", "type": "imageInput", "params": {}},
      {"id": "threshold", "type": "threshold", "params": {"threshold": 128}}
    ],
    "edges": [{"from": "src.image", "to": "threshold.input"}],
    "output": {"source": "threshold.image", "formatSourceInputId": "src"},
    "embeddedModules": {}
  },
  "inputs": {
    "src": {"kind": "upload", "field": "file_a"}
  }
}
```

成功時は`201 Created`でセッションIDを返します。

```json
{"sessionId": "生成されたUUID"}
```

### `POST /api/v1/sessions/{sid}/renders`

セッション作成時に保存した画像を使って処理します。画像は再送せず、変更したパラメータをJSONで送ります。

```json
{
  "seq": 1,
  "mode": "preview",
  "paramsByNode": {"threshold": {"threshold": 180}},
  "previewNodeIds": ["threshold"]
}
```

- `mode`は`preview`または`full`。
- `paramsByNode`はノードIDごとの現在の設定値。
- `previewNodeIds`は中間画像も取得するノードID。最大10個。
- 現在は二値化（`threshold` / `binarize`）とエッジ抽出に対応します。
- 処理グラフの各処理ノードは、画像入力が1つの構成に対応します。

応答例：

```json
{
  "seq": 1,
  "renderId": "renderのUUID",
  "warnings": [],
  "files": [
    {"id": "output", "kind": "output", "mimeType": "image/png", "fileName": "output.png"},
    {"id": "生成されたID", "kind": "preview", "nodeId": "threshold", "mimeType": "image/png", "fileName": "preview-1.png"}
  ]
}
```

`preview`の出力は長辺512px以内のPNG、`full`は入力画像の形式（形式を決める入力がない場合はPNG）で返します。現在、`warnings`は常に空配列です。

### `GET /api/v1/sessions/{sid}/renders/{rid}/files/{fid}`

render応答の`renderId`と`files[].id`を使って画像本体を取得します。出力画像は`fid=output`です。応答はJSONではなく、`image/png`などの画像バイナリです。

### `DELETE /api/v1/sessions/{sid}`

セッションおよび保存済みrender画像を破棄します。成功時は本文なしの`204 No Content`です。

## 3. 通信全体の流れ

```mermaid
sequenceDiagram
  participant UI as Reactフロントエンド
  participant API as FastAPI
  participant Store as メモリ上のSessionStore

  UI->>API: POST /api/v1/sessions<br/>workflow JSON + 画像ファイル
  API->>Store: UUIDを発行して画像・workflowを保存
  API-->>UI: 201 {sessionId}
  UI->>API: POST /api/v1/sessions/{sid}/renders<br/>JSON: seq, mode, paramsByNode
  API->>Store: sidから画像・workflowを取得
  API->>API: workflowを検証して画像処理
  API->>Store: render画像を一時保存
  API-->>UI: renderIdとfiles[]
  UI->>API: GET /api/v1/sessions/{sid}/renders/{rid}/files/{fid}
  API-->>UI: 画像バイナリ
  UI->>UI: 結果画像を表示
  UI->>API: DELETE /api/v1/sessions/{sid}
  API->>Store: セッションとrenderを削除
  API-->>UI: 204 No Content
```

閾値を変更するときは、同じ`sessionId`でrender APIを再度呼びます。画像はアップロードし直さず、`paramsByNode`内の閾値を変更します。

## 4. セッションの一時保持

現在は`backend/src/services/session_store.py`のプロセス内メモリに保存します。

- 最終アクセスから10分で期限切れ。期限切れの削除は次回アクセス時に行います。
- 画像1ファイルは最大10 MiB、セッションへの合計アップロードは最大25 MiB。
- 画像はPNG、JPEG、BMPを受け付けます。最大画素数は2,500万画素です。
- 同時に最大100セッション、保存データ合計256 MiBを上限とします。
- 1セッションに保持するrenderは最大8件、1renderの画像データは最大25 MiBです。
- サーバープロセスの再起動でセッションは失われます。複数worker間でも共有されません。

## 5. 共通ヘッダー・エラー

- FastAPIは`X-Request-ID`を受け取り、ない場合はUUIDを生成します。応答ヘッダーとログに記録します。
- エラー応答には`error.code`、`error.message`、`error.details`、`error.requestId`を含めます。
- 主なエラーは`404 NOT_FOUND`、`413 PAYLOAD_TOO_LARGE`、`415 UNSUPPORTED_MEDIA_TYPE`、`422 INVALID_WORKFLOW`、`429 TOO_MANY_REQUESTS`です。
- workspace・module API は認証なしで、`LOCAL_DEVELOPMENT_UID`（未指定時は`local-dev`）を全リクエストに使用します。セッションAPIも認証なしです。
- CORSは開発用`http://localhost:5173`を許可しています。デプロイ先frontendのオリジンは追加が必要です。

## 6. 設計書 v0.3 との差分・次の実装候補

1. 本番利用前にFirebase IDトークン検証とセッション所有者の確認を導入する。
2. `GET /api/v1/operations`で処理定義（ポート、型、初期値、範囲）を返し、render側と共有。
3. lesson画像カタログ、埋め込みモジュール、複数入力・複数ポートの実行。
4. 欠落入力時の警告、Renderのfrontend URLを含む環境別CORS設定。
5. workspace・module APIをフロントエンドへ接続。
6. preview scheduler側の150ms制御、処理中1件の制御、古い`seq`結果の表示抑止。

また、現在のfrontend API clientは旧`/imageProcess`を使用しており、セッションAPIへの移行はまだ行われていません。

## 7. 関連テストデータ

セッションAPIをSwagger UIやcurlで試すサンプルは[`backend/test_data/sessions/README.md`](../backend/test_data/sessions/README.md)にあります。

## 8. FastAPI実装状況と設計書v0.3との差分

以下のAPIはFastAPIにルートが登録されており、サーバーから呼び出せます。workspace・moduleはFirestore Emulatorの環境変数設定が必要です。

| API | v0.3で想定する送受信 | 現在との差分 |
|---|---|---|
| `GET /api/v1/operations` | レジストリ登録済み処理の定義一覧をJSONで返す | FastAPI実装済み。セッションrenderの対応処理と同期 |
| `POST/GET/PATCH/DELETE /api/v1/workspaces...` | workflowとlayoutをJSONで保存・取得 | FastAPI実装済み。Firestore repositoryへ接続 |
| `POST/GET/PATCH/DELETE /api/v1/modules...` | モジュールgraphとinterfaceをJSONで登録・取得 | FastAPI実装済み。Firestore repositoryへ接続 |
| Firebase認証 | 将来、対象APIでBearer ID tokenを受け取る | 現段階では未導入。APIは認証なし |

### `GET /api/v1/operations`

リクエスト本文はありません。応答はReact Flowのノード生成・ポート描画・設定UI生成に使う定義です。

```json
{
  "operations": [
    {
      "type": "threshold",
      "label": "二値化",
      "inputs": [{"id": "input", "label": "画像", "dataType": "image", "required": true}],
      "outputs": [{"id": "image", "label": "二値化画像", "dataType": "image"}],
      "params": {
        "threshold": {
          "type": "integer",
          "label": "閾値",
          "min": 0,
          "max": 255,
          "default": 128
        }
      }
    },
    {
      "type": "edge_extraction",
      "label": "エッジ抽出",
      "inputs": [{"id": "input", "label": "画像", "dataType": "image", "required": true}],
      "outputs": [{"id": "image", "label": "エッジ画像", "dataType": "image"}],
      "params": {}
    }
  ]
}
```

`type`はworkflow nodeの`type`と一致させます。ポートIDはworkflow edgeの`from`・`to`と一致させます。API向け処理定義は`backend/src/routers/v1/operation_definitions.py`に置きます。Operations APIは一覧を取得し、sessionはworkflow検証に定義を使ったうえで、画像処理の実行を既存の`backend/src/lib/image_processing/controller.py`へ委譲します。登録済み処理は二値化、エッジ抽出、グレースケール、コントラスト、色相回転、彩度・明度調整、BGR/HLS変換です。

新しい処理を追加するときは画像処理関数を実装し、`OperationDefinition`を作って`register_operation(...)`で登録します。登録内容が一覧APIとworkflow実行の両方に反映されます。Pythonコード自体をAPIから追加する機能ではなく、新しい処理のコード追加とサーバー再起動は必要です。

### Workspaces API

#### `POST /api/v1/workspaces`

workspaceを新規保存します。認証は行わず、`LOCAL_DEVELOPMENT_UID`（未指定時は`local-dev`）をownerとして保存します。初期visibilityは`private`、revisionは1です。新規作成時の公開設定は受け付けず、作成後にPATCHで変更します。

リクエスト例：

```json
{
  "title": "二値化の練習",
  "description": "閾値を変えて結果を比較する",
  "graph": {
    "schemaVersion": 1,
    "nodes": [
      {"id": "src", "type": "imageInput", "params": {}},
      {"id": "threshold", "type": "threshold", "params": {"threshold": 128}}
    ],
    "edges": [{"from": "src.image", "to": "threshold.input"}],
    "output": {"source": "threshold.image", "formatSourceInputId": "src"},
    "embeddedModules": {}
  },
  "layout": {
    "nodePositions": {"threshold": {"x": 120, "y": 80}},
    "viewport": {"x": 0, "y": 0, "zoom": 1},
    "activeTab": "node",
    "collapsedIds": [],
    "previewNodeIds": ["threshold"]
  }
}
```

応答例（`201 Created`）：

```json
{
  "id": "workspace-id",
  "ownerUid": "firebase-uid",
  "title": "二値化の練習",
  "description": "閾値を変えて結果を比較する",
  "visibility": "private",
  "graph": {},
  "layout": {},
  "revision": 1,
  "createdAt": "2026-12-12T00:00:00Z",
  "updatedAt": "2026-12-12T00:00:00Z",
  "thumbnailSpec": {}
}
```

#### `GET /api/v1/workspaces?scope=mine|public`

認証は不要です。既定の`scope`は`mine`、`limit`は20で、1〜100を指定できます。応答は概要一覧と次ページ用カーソルを含みます。

```json
{
  "items": [{
    "id": "workspace-id",
    "title": "二値化の練習",
    "description": "閾値を変えて結果を比較する",
    "visibility": "private",
    "updatedAt": "2026-12-12T00:00:00Z",
    "thumbnailSpec": {}
  }],
  "nextCursor": null
}
```

#### `GET /api/v1/workspaces/{id}`

workflow復元に必要な詳細を返します。ローカル開発用UIDが所有するworkspace、または公開workspaceを取得できます。

#### `PATCH /api/v1/workspaces/{id}`

revisionを照合して部分更新します。一致しなければ`409 REVISION_CONFLICT`を返します。

リクエスト例：

```json
{
  "revision": 3,
  "title": "二値化の比較",
  "graph": {},
  "layout": {}
}
```

成功応答例（`200 OK`）。`updatedAt`はこの応答に含めず、必要なら詳細取得で読み直します。

```json
{
  "id": "workspace-id",
  "revision": 4
}
```

公開範囲を変更するときも、同じPATCHで`visibility`を`public`または`private`に設定します。revisionが一致しない場合は`409 REVISION_CONFLICT`、他人のworkspaceや存在しないworkspaceの更新・削除は`404 NOT_FOUND`です。

#### `DELETE /api/v1/workspaces/{id}`

所有者のworkspaceを削除します。成功時は`204 No Content`です。

### Modules API

#### `POST /api/v1/modules`

再利用可能な処理グラフと、外部に公開するinterfaceを登録します。認証は行わず、`LOCAL_DEVELOPMENT_UID`（未指定時は`local-dev`）をownerとして保存します。新規moduleは`private`、`revision=1`、`version=1`で作成されます。公開範囲は作成後にPATCHで変更します。

リクエスト例：

```json
{
  "title": "二値化ブロック",
  "description": "画像を指定閾値で二値化する",
  "graph": {
    "nodes": [{"id": "bin", "type": "threshold", "params": {"threshold": 128}}],
    "edges": []
  },
  "interface": {
    "inputs": [{"id": "image", "targets": ["bin.input"]}],
    "outputs": [{"id": "image", "source": "bin.image"}],
    "parameters": [{"id": "threshold", "target": "bin.threshold", "default": 128}]
  }
}
```

応答例（`201 Created`）：

```json
{
  "id": "module-id",
  "ownerUid": "firebase-uid",
  "title": "二値化ブロック",
  "description": "画像を指定閾値で二値化する",
  "visibility": "private",
  "graph": {},
  "interface": {},
  "revision": 1,
  "version": 1,
  "createdAt": "2026-12-14T00:00:00Z",
  "updatedAt": "2026-12-14T00:00:00Z"
}
```

#### `GET /api/v1/modules?scope=mine|public`

認証なしでmoduleの概要一覧を`items`と`nextCursor`で返します。クエリはworkspace一覧と同じ`scope`、`limit`、`cursor`を使います。概要には`version`が含まれます。

#### `GET /api/v1/modules/{id}`

取り込みに必要なgraphとinterfaceを含むmodule詳細を返します。ローカル開発用UIDが所有する非公開moduleと公開moduleを取得できます。

#### `PATCH /api/v1/modules/{id}`

revisionを照合して部分更新します。成功ごとにrevisionを増やし、graphまたはinterfaceが実際に変わった場合はversionも増やします。不一致は`409 REVISION_CONFLICT`です。タイトル・説明・公開範囲のみの変更ではversionは変わりません。

リクエスト例：

```json
{
  "revision": 2,
  "title": "二値化ブロック v2",
  "graph": {},
  "interface": {}
}
```

#### `DELETE /api/v1/modules/{id}`

所有者のmoduleを削除します。成功時は`204 No Content`です。

## 9. 差分の読み方

- **実装済み**：現在の`backend/src`にエンドポイントと処理があります。
- **実装済み。認証なし**：API機能は動作しますが、Firebase ID token検証はありません。workspace・module はローカル開発用の共通UIDを所有者に使います。
- **未実装**：現在のFastAPIでは呼び出せません。
- `POST /imageProcess`は既存frontendの接続を維持する旧APIです。セッションAPIへ移行するまでは並行して残します。
