# 二値化Session APIの一連の確認

バックエンドを起動し、リポジトリrootで実行します。以下では `curl` とJSON抽出用の `jq` を使います。現状のSession APIはFirebase認証なしで動作します。

## 1. 画像付きでセッションを作成

```bash
CREATE_RESPONSE=$(curl -sS -X POST http://localhost:8000/api/v1/sessions \
  -F 'request=<backend/test_data/sessions/create_request.json' \
  -F 'file_a=@backend/test_data/sessions/sample.png;type=image/png')
printf '%s\n' "$CREATE_RESPONSE"
SID=$(printf '%s' "$CREATE_RESPONSE" | jq -r '.sessionId')
```

成功時は `201 Created` と `sessionId` が返ります。この画像とworkflowはセッションに保持されるので、後続のrenderでは画像を再送しません。

## 2. 閾値128でプレビュー

```bash
PREVIEW_RESPONSE=$(curl -sS -X POST "http://localhost:8000/api/v1/sessions/$SID/renders" \
  -H 'Content-Type: application/json' \
  --data-binary @backend/test_data/sessions/render_preview.json)
printf '%s\n' "$PREVIEW_RESPONSE"
PREVIEW_RID=$(printf '%s' "$PREVIEW_RESPONSE" | jq -r '.renderId')
OUTPUT_FID=$(printf '%s' "$PREVIEW_RESPONSE" | jq -r '.files[] | select(.kind == "output") | .id')
PREVIEW_FID=$(printf '%s' "$PREVIEW_RESPONSE" | jq -r '.files[] | select(.kind == "preview") | .id')
```

成功時は `200 OK`。応答には `renderId` と、最終出力・中間プレビューのファイルIDが含まれます。

## 3. プレビュー画像を取得

```bash
curl -sS "http://localhost:8000/api/v1/sessions/$SID/renders/$PREVIEW_RID/files/$OUTPUT_FID" \
  -o threshold-128-preview.png
curl -sS "http://localhost:8000/api/v1/sessions/$SID/renders/$PREVIEW_RID/files/$PREVIEW_FID" \
  -o threshold-128-intermediate.png
```

`threshold-128-preview.png` が最終出力、`threshold-128-intermediate.png` が二値化ノードの中間画像です。

## 4. 閾値を200に変更して本実行

画像は再送せず、render JSONのパラメータだけを変えます。

```bash
FULL_RESPONSE=$(curl -sS -X POST "http://localhost:8000/api/v1/sessions/$SID/renders" \
  -H 'Content-Type: application/json' \
  --data-binary @backend/test_data/sessions/render_full.json)
printf '%s\n' "$FULL_RESPONSE"
FULL_RID=$(printf '%s' "$FULL_RESPONSE" | jq -r '.renderId')
FULL_FID=$(printf '%s' "$FULL_RESPONSE" | jq -r '.files[] | select(.kind == "output") | .id')
curl -sS "http://localhost:8000/api/v1/sessions/$SID/renders/$FULL_RID/files/$FULL_FID" \
  -o threshold-200-full.png
```

`render_full.json` は `mode: "full"`、`threshold: 200`、`seq: 2` を指定しています。

## 5. 範囲外の閾値を送るエラー確認

```bash
curl -i -X POST "http://localhost:8000/api/v1/sessions/$SID/renders" \
  -H 'Content-Type: application/json' \
  --data-binary @backend/test_data/sessions/render_invalid_threshold.json
```

閾値が0〜255の範囲外なので `422` と `PARAM_OUT_OF_RANGE` が返る想定です。

## 6. セッションを削除

```bash
curl -i -X DELETE "http://localhost:8000/api/v1/sessions/$SID"
```

成功時は `204 No Content`。削除後に同じセッションのrenderや画像を取得すると `404 NOT_FOUND` になります。

## 使用するJSON

- `create_request.json`: `src`画像入力から二値化ノードへつなぐworkflow
- `render_preview.json`: 閾値128でプレビューし、二値化ノードの中間画像も要求
- `render_full.json`: 閾値200で元サイズの最終出力を要求
- `render_invalid_threshold.json`: 範囲外パラメータのエラー確認
- `sample.png`: multipartでアップロードする入力画像
