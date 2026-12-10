import base64
import cv2
import numpy as np
import json

from .core.image_processor import ImageProcessor


def process_image(request_data):

    # JSONの分解
    image_data = request_data["imageBase64"]
    operation = request_data["processName"]
    arguments = request_data.get("arguments", {})

    # Data URIのヘッダーを除去
    if "," in image_data:
        base64_str = image_data.split(",", 1)[1]
    else:
        base64_str = image_data

    # Base64デコード
    image_bytes = base64.b64decode(base64_str, validate=True)
    image_array = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(image_array, cv2.IMREAD_UNCHANGED)

    if image is None:
        raise ValueError("Invalid image data")

    # ImageProcessor生成
    processor = ImageProcessor(image)

    # 実行する関数を辞書に登録
    operations = {
        "binarize": processor.binarize,
        "edge_extraction": processor.edge_extraction
    }

    # 登録されている関数か確認
    if operation not in operations:
        raise ValueError(f"Unknown operation: {operation}")

    # 関数実行
    result = operations[operation](**arguments)


    ret, dst_data = cv2.imencode('.jpg', result)
    result_base64 = base64.b64encode(dst_data.tobytes()).decode("utf-8")
    uri_result = "data:image/jpeg;base64,"+result_base64

    data = {
        "condition": "SUCCESS",
        "imageBase64": uri_result,
        "processName": operation,
    }

    json_str = json.dumps(data, ensure_ascii=False, indent=2)

    #もしかしたらここでbase64にして完全なjsonにしてしまうかもしれない
    #   condition: String
    #   imageBase64: String
    #   processName: String

    return json_str