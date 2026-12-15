import cv2
import numpy as np


def _detectImageType(image):
    """
    3ch画像を二値・グレー・カラーに分類
    """

    b, g, r = cv2.split(image)

    is_gray = (
        np.array_equal(b, g)
        and np.array_equal(g, r)
    )

    if not is_gray:
        return "color"

    if np.all((b == 0) | (b == 255)):
        return "binary"

    return "grayscale"


def _find(parent, x):

    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]

    return x


def _union(parent, a, b):

    ra = _find(parent, a)
    rb = _find(parent, b)

    if ra != rb:
        parent[rb] = ra


def _connectedLabeling(image, threshold, connectivity, image_type):

    height, width = image.shape[:2]

    # 二値画像
    if image_type == "binary":

        _, labels = cv2.connectedComponents(
            image[:, :, 0],
            connectivity=connectivity
        )

        return labels

    # グレー画像
    if image_type == "grayscale":

        feature = image[:, :, 0].astype(np.float32)

    # カラー画像
    else:

        feature = cv2.cvtColor(
            image,
            cv2.COLOR_BGR2LAB
        ).astype(np.float32)

    total = height * width

    parent = np.arange(total, dtype=np.int32)

    if connectivity == 4:
        neighbors = [(0, 1), (1, 0)]
    else:
        neighbors = [
            (0, 1),
            (1, 0),
            (1, 1),
            (1, -1)
        ]

    for dy, dx in neighbors:

        y1 = max(0, -dy)
        y2 = min(height, height - dy)

        x1 = max(0, -dx)
        x2 = min(width, width - dx)

        a = feature[y1:y2, x1:x2]
        b = feature[y1+dy:y2+dy, x1+dx:x2+dx]

        if image_type == "grayscale":
            diff = np.abs(a - b)
        else:
            diff = np.linalg.norm(a - b, axis=2)

        ys, xs = np.where(diff <= threshold)

        for y, x in zip(ys, xs):

            py = y + y1
            px = x + x1

            qy = py + dy
            qx = px + dx

            p = py * width + px
            q = qy * width + qx

            _union(parent, p, q)

    roots = np.fromiter(
        (_find(parent, i) for i in range(total)),
        dtype=np.int32,
        count=total
    )

    _, inverse = np.unique(
        roots,
        return_inverse=True
    )

    labels = (
        inverse.reshape(height, width) + 1
    ).astype(np.int32)

    return labels


def labeling(image, threshold=10, connectivity=8, alpha=0.35):

    image_type = _detectImageType(image)

    height, width = image.shape[:2]

    labels = _connectedLabeling(
        image,
        threshold,
        connectivity,
        image_type
    )

    num_labels = int(labels.max()) + 1

    colors = np.zeros((num_labels, 3), dtype=np.uint8)

    for i in range(1, num_labels):
        hue = int((i - 1) * 180 / (num_labels - 1)) if num_labels > 2 else 0

        colors[i] = [
            hue,
            255,
            255
        ]

    # HSVからBGRに変換
    colors = cv2.cvtColor(
        colors.reshape(1, -1, 3),
        cv2.COLOR_HSV2BGR
    ).reshape(-1, 3)

    colors[0] = 0
    color_image = colors[labels]

    # 半透明合成
    result = image.copy()

    foreground = labels > 0

    blended = cv2.addWeighted(
        image,
        1 - alpha,
        color_image,
        alpha,
        0
    )

    result[foreground] = blended[foreground]

    return result