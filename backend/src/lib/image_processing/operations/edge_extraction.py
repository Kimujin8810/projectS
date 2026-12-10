import cv2


def edge_extraction(image):

    channels = cv2.split(image)

    edge_channels = []

    for channel in channels:

        sobel_x = cv2.Sobel(channel, cv2.CV_64F, 1, 0, ksize=3)
        sobel_y = cv2.Sobel(channel, cv2.CV_64F, 0, 1, ksize=3)

        edge = cv2.magnitude(sobel_x, sobel_y)
        edge = cv2.convertScaleAbs(edge)

        edge_channels.append(edge)

    return cv2.merge(edge_channels)