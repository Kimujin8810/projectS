
import cv2
import numpy as np


def _detectImageType(image):
    """
    3ch画像をカラー・グレースケール・2値画像に分類する
    """

    b, g, r = cv2.split(image)

    # すべてのチャンネルが同じか
    is_gray = (
        np.array_equal(b, g)
        and np.array_equal(g, r)
    )

    if not is_gray:
        return "color"

    # 画素値が0と255だけか
    is_binary = np.all(
        (b == 0) | (b == 255)
    )

    if is_binary:
        return "binary"

    return "grayscale"


def _weightedHoughLinesP(
    gray,
    rho,
    theta,
    threshold,
    minLineLength,
    maxLineGap,
    maxLines=100
):
    """
    輝度値を投票重みにする独自の確率的ハフ変換。

    threshold:
        輝度を0～1に正規化した重みの累積値。
        白画素1個を投票値1として扱う。
    """

    height, width = gray.shape

    # 画素座標
    ys, xs = np.nonzero(gray)

    if len(xs) == 0:
        return []

    # 輝度値を投票重みにする
    weights = gray[ys, xs].astype(np.float32) / 255.0

    # ハフ空間の設定
    diag = int(np.ceil(np.hypot(width, height)))
    rho_bins = np.arange(-diag, diag + rho, rho)
    theta_values = np.arange(0, np.pi, theta)

    cos_t = np.cos(theta_values)
    sin_t = np.sin(theta_values)

    accumulator = np.zeros(
        (len(theta_values), len(rho_bins)),
        dtype=np.float32
    )

    # 全画素から重み付き投票
    for i, (c, s) in enumerate(zip(cos_t, sin_t)):

        rhos = xs * c + ys * s

        indices = np.round(
            (rhos + diag) / rho
        ).astype(np.int32)

        valid = indices < len(rho_bins)

        accumulator[i] = np.bincount(
            indices[valid],
            weights=weights[valid],
            minlength=len(rho_bins)
        )

    lines = []

    # 投票値の大きい直線から検出
    for _ in range(maxLines):

        idx = np.argmax(accumulator)
        ti, ri = np.unravel_index(
            idx, accumulator.shape
        )

        vote = accumulator[ti, ri]

        if vote < threshold:
            break

        angle = theta_values[ti]
        rho_value = rho_bins[ri]

        c = np.cos(angle)
        s = np.sin(angle)

        # 検出した直線付近の画素を抽出
        distances = np.abs(
            xs * c + ys * s - rho_value
        )

        support = distances <= max(1.5, rho * 1.5)

        px = xs[support]
        py = ys[support]

        if len(px) > 0:

            # 直線方向に射影
            projection = -px * s + py * c

            order = np.argsort(projection)

            px = px[order]
            py = py[order]
            projection = projection[order]

            # maxLineGapに基づいて線分を分割
            split_points = np.where(np.diff(projection) > maxLineGap + 1)[0] + 1

            groups = np.split(np.arange(len(px)),split_points)

            for group in groups:

                if len(group) < 2:
                    continue

                x1 = int(px[group[0]])
                y1 = int(py[group[0]])

                x2 = int(px[group[-1]])
                y2 = int(py[group[-1]])

                length = np.hypot(x2 - x1, y2 - y1)

                if length >= minLineLength:
                    lines.append((x1, y1, x2, y2))

        # 同じ直線の重複検出を抑制
        t_start = max(0, ti - 2)
        t_end = min(len(theta_values), ti + 3)

        r_start = max(0, ri - 3)
        r_end = min(len(rho_bins), ri + 4)

        accumulator[t_start:t_end, r_start:r_end] = 0

    return lines


def houghTransform(image,rho=1,theta=np.pi / 180,threshold=10,minLineLength=10,maxLineGap=10,lineColor=(0, 0, 255),thickness=1):
    image_type = _detectImageType(image)

    gray = cv2.cvtColor(image,cv2.COLOR_BGR2GRAY)

    if image_type == "binary":

        lines = cv2.HoughLinesP(gray,rho=rho,theta=theta,threshold=threshold,minLineLength=minLineLength,maxLineGap=maxLineGap)

        result_lines = []

        if lines is not None:
            result_lines = [
                tuple(line[0])
                for line in lines
            ]

    else:

        result_lines = _weightedHoughLinesP(gray,rho,theta,threshold,minLineLength,maxLineGap)

    result = image.copy()

    for x1, y1, x2, y2 in result_lines:
        cv2.line(result,(x1, y1),(x2, y2),lineColor,thickness)

    return result