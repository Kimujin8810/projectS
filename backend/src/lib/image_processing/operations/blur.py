import cv2

def gaussianBlur(image, blur_amount):
    return cv2.GaussianBlur(image, (0, 0), sigmaX=blur_amount)