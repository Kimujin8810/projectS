import base64
import cv2
import numpy as np

from .core.image_processor import ImageProcessor


def process_image(request_data):

    # JSONの分解
    image_data = request_data["imageBase64"]
    operation = request_data["processName"]
    arguments = request_data.get("arguments", {})

    # Base64デコード
    image_bytes = base64.b64decode(image_data, validate=True)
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

    #もしかしたらここでbase64にして完全なjsonにしてしまうかもしれない
    #   condition: String
    #   imageBase64: String
    #   processName: String

    return result