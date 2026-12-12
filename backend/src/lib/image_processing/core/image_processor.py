import cv2
from ..operations import binarize, edgeExtraction, rotateHue, adjustLightness, adjustSaturation, hlsToBgr, bgrToHls, grayscale, contrast

class ImageProcessor:


    def __init__(self, image):
        self.image = self.ensure3ch(image)


    def ensure3ch(self, image): #RGBAの場合も可能性アリ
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
        self.image = self.ensure3ch(self.image)
        return self.image


    def edgeExtraction(self):
        self.image = edgeExtraction(self.image)
        self.image = self.ensure3ch(self.image)
        return self.image
    

    def rotateHue(self, angle=0):
        if type(angle) not in (int, float):
            raise ValueError("angle must be a number")
        
        if not -360 <= angle <= 360:
            raise ValueError("angle must be between -360 and 360")

        self.image = rotateHue(self.image, angle)
        self.image = self.ensure3ch(self.image)
        return self.image
    

    def adjustSaturation(self, percentage=100):
        if type(percentage) not in (int, float):
            raise ValueError("percentage must be a number")

        if not 0 <= percentage <= 200:
            raise ValueError("percentage must be between 0 and 200")

        self.image = adjustSaturation(self.image, percentage)
        return self.image
    
    def adjustLightness(self, percentage=100):

        if type(percentage) not in (int, float):
            raise ValueError("percentage must be a number")

        if not 0 <= percentage <= 200:
            raise ValueError("percentage must be between 0 and 200")

        self.image = adjustLightness(self.image, percentage)

        return self.image
    
    def hlsToBgr(self):
        self.image = hlsToBgr(self.image)
        self.image = self.ensure3ch(self.image)
        return self.image 

    def bgrToHls(self):
        self.image = bgrToHls(self.image)
        self.image = self.ensure3ch(self.image)
        return self.image 

    def grayscale(self):
        self.image = grayscale(self.image)
        self.image = self.ensure3ch(self.image)
        return self.image 
    
    def contrast(self, ratio=100):

        if type(ratio) not in (int, float):
            raise ValueError("percentage must be a number")

        if not 0 <= ratio <= 200:
            raise ValueError("percentage must be between 0 and 200")

        self.image = contrast(self.image, ratio)

        return self.image