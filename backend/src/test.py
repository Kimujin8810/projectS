import cv2

from types import SimpleNamespace
from lib.image_processing.controller import processImage


def main():

    # 1. ローカル画像を読み込む
    image_path = "./test/lenna.jpg"

    image = cv2.imread(image_path)

    if image is None:
        raise ValueError("Failed to load image")

    # 4. リクエストデータを作成
    #request_data = SimpleNamespace(image=image,operation="bgrToHls",arguments={})
    #success, image, process_name = processImage(request_data)

    #request_data = SimpleNamespace(image=image,operation="adjustLightness",arguments={"percentage": 100})
    #success, image, process_name = processImage(request_data)

    #request_data = SimpleNamespace(image=image,operation="hlsToBgr",arguments={})
    #success, image, process_name = processImage(request_data)
    request_data = SimpleNamespace(image=image,operation="affineTransform",arguments={"scale_percent":200, "angle":0, "tx":200, "ty":0})
    success, image, process_name = processImage(request_data)

    if success:
        print(f"{process_name}: SUCCESS")

        cv2.imshow("Processed Image", image)
        cv2.waitKey(0)
        cv2.destroyAllWindows()

    else:
        print(f"{process_name}: ERROR")


    # 6. 処理結果を表示
    #cv2.imshow("Processed Image", image)

    cv2.waitKey(0)
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()