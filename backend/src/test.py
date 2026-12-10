import sys
import json
import cv2

from lib.image_processing.controller import process_image


def main():

    # JSONファイルのパスを取得
    if len(sys.argv) < 2:
        print("Usage: python test_image.py <request.json>")
        return

    json_path = sys.argv[1]

    # JSON読み込み
    with open(json_path, "r", encoding="utf-8") as f:
        request_data = json.load(f)

    # 画像処理実行
    result = process_image(request_data)

    # 処理結果を表示
    cv2.imshow("Image Processing Result", result)

    # キー入力までウィンドウを表示
    cv2.waitKey(0)
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()