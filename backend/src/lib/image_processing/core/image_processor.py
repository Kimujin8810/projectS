import cv2
from ..operations import binarize, edge_extraction

class ImageProcessor:

    def __init__(self, image):
        self.image = self.ensure_3ch(image)

    def ensure_3ch(self, image): #RGBAの場合も可能性アリ

        if len(image.shape) == 2:
            image = cv2.cvtColor(image, cv2.COLOR_GRAY2BGR)

        elif len(image.shape) == 3 and image.shape[2] == 3:
            pass

        else:
            raise ValueError("Image must have 1 or 3 channels")

        return image

    def binarize(self, threshold=128):

        if type(threshold) is not int:
            raise ValueError("threshold must be an integer")

        if not 0 <= threshold <= 255:
            raise ValueError("threshold must be between 0 and 255")

        self.image = binarize(self.image, threshold)

        self.image = self.ensure_3ch(self.image)

        return self.image

    def edge_extraction(self):

        self.image = edge_extraction(self.image)

        self.image = self.ensure_3ch(self.image)

        return self.image