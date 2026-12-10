import cv2


def binarize(image, threshold=128):

    channels = cv2.split(image)

    binary_channels = []

    for channel in channels:
        _, binary = cv2.threshold(channel, threshold, 255, cv2.THRESH_BINARY)

        binary_channels.append(binary)

    binary = cv2.merge(binary_channels)

    return binary