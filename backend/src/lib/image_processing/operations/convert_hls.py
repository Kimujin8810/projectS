import cv2
import numpy as np

def hlsToBgr(image):
    return cv2.cvtColor(image, cv2.COLOR_HLS2BGR)


def bgrToHls(image):
    return cv2.cvtColor(image, cv2.COLOR_BGR2HLS)

def rotateHue(image, angle):

    image = image.astype(np.int16)

    #angleは-360~360で来ることを想定
    hue_shirt = angle/2

    image[:, :, 0] = (image[:, :, 0] + hue_shirt) % 180

    return image.astype(np.uint8)


def adjustSaturation(image, percentage):

    hls = image.astype(np.float32)

    factor = percentage / 100

    hls[:, :, 2] *= factor

    hls = np.clip(hls, 0, 255)

    return hls.astype(np.uint8)

def adjustLightness(image, percentage):

    hls = image.astype(np.float32)

    factor = percentage / 100

    hls[:, :, 1] *= factor

    hls = np.clip(hls, 0, 255)

    return hls.astype(np.uint8)