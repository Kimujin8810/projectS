import base64
import cv2
import numpy as np
import json

from .core.image_processor import ImageProcessor


def processImage(request_data):

    operation = getattr(request_data, "operation", "unknown")

    try:
        # 1. リクエストデータの取得
        image = request_data.image
        arguments = request_data.arguments

        if image is None:
            raise ValueError("Invalid image data")

        # 2. ImageProcessor生成と操作の検証
        processor = ImageProcessor(image)

        operations = {
            "binarize": processor.binarize,
            "edgeExtraction": processor.edgeExtraction,
            "hlsToBgr": processor.hlsToBgr,
            "bgrToHls": processor.bgrToHls,
            "rotateHue": processor.rotateHue,
            "adjustSaturation": processor.adjustSaturation,
            "adjustLightness": processor.adjustLightness,
            "grayscale": processor.grayscale,
            "contrast": processor.contrast,
            "gaussianBlur": processor.gaussianBlur,
            "affineTransform": processor.affineTransform,
            "houghTransform": processor.houghTransform,
            "labeling": processor.labeling
        }

        if operation not in operations:
            raise ValueError(f"Unknown operation: {operation}")

        # 3. 画像処理の実行
        processed_image = operations[operation](**arguments)

        # 4. 処理結果の検証
        if processed_image is None or processed_image.size == 0:
            raise RuntimeError("Image processing returned empty result")

        # 5. 正常終了
        return True, processed_image, operation

    except Exception as e:
        # 6. 異常終了
        print(f"Image processing error: {e}")
        return False, None, operation