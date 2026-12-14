import cv2

def createAffineMatrix(image, scale, angle, tx, ty):
    h, w = image.shape[:2]

    matrix = cv2.getRotationMatrix2D(
        (w / 2, h / 2),
        angle,
        scale
    )

    matrix[0, 2] += tx
    matrix[1, 2] += ty

    return matrix


def affineTransform(image, scale, angle, tx, ty):
    h, w = image.shape[:2]

    matrix = createAffineMatrix(image, scale, angle, tx, ty)

    a, b, c = matrix[0]
    d, e, f = matrix[1]

    # print(a, b, c, d, e, f)

    return cv2.warpAffine(image, matrix, (w, h))