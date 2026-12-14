import cv2
import numpy as np


def grayscale(image):
    return cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)

def contrast(image, ratio=100):

    image = image.astype(np.float32)
    contrast_image = 128 + (image - 128) * (ratio / 100)
    contrast_image = np.clip(contrast_image, 0, 255)
    return contrast_image.astype(np.uint8)