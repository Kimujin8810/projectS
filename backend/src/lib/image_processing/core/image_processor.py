import cv2
import numpy as np
from ..operations import binarize, edgeExtraction, rotateHue, adjustLightness, adjustSaturation, hlsToBgr, bgrToHls, grayscale, contrast, gaussianBlur, affineTransform, houghTransform, labeling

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
            raise ValueError("ratio must be a number")

        if not 0 <= ratio <= 200:
            raise ValueError("ratio must be between 0 and 200")

        self.image = contrast(self.image, ratio)

        return self.image
    
    def gaussianBlur(self, blur_amount=10):

        if type(blur_amount) not in (int, float):
            raise ValueError("blur_amount must be a number")

        if not 0 <= blur_amount<= 100:
            raise ValueError("blur_amount must be between 0 and 100")

        self.image = gaussianBlur(self.image, blur_amount)

        return self.image

    def affineTransform(self, scale_percent=100, angle=0, tx=0, ty=0):

        if type(scale_percent) not in (int, float):
            raise ValueError("scale_percent must be a number")

        if not 1 <= scale_percent <= 200:
            raise ValueError("scale_percent must be between 1 and 200")

        if type(angle) not in (int, float):
            raise ValueError("angle must be a number")

        if not -360 <= angle <= 360:
            raise ValueError("angle must be between -360 and 360")

        if type(tx) not in (int, float):
            raise ValueError("tx must be a number")

        if not -200 <= tx <= 200:
            raise ValueError("tx must be between -200 and 200")

        if type(ty) not in (int, float):
            raise ValueError("ty must be a number")

        if not -200 <= ty <= 200:
            raise ValueError("ty must be between -200 and 200")

        scale = scale_percent / 100.0

        self.image = affineTransform(self.image,scale,angle,tx,ty)

        return self.image
    
    def houghTransform(self,rho=1,theta=1,threshold=10,minLineLength=10,maxLineGap=10):
        if type(rho) not in (int, float):
            raise ValueError("rho must be a number")

        if not 1 <= rho <= 100:
            raise ValueError("rho must be between 1 and 100")

        if type(theta) not in (int, float):
            raise ValueError("theta must be a number")

        if not 0 < theta <= 180:
            raise ValueError("theta must be between 0 and 180")

        if type(threshold) not in (int, float):
            raise ValueError("threshold must be a number")

        if not 0 <= threshold <= 200:
            raise ValueError("threshold must be between 0 and 200")

        if type(minLineLength) not in (int, float):
            raise ValueError("minLineLength must be a number")

        if not 0 <= minLineLength <= 1000:
            raise ValueError("minLineLength must be between 0 and 1000")

        if type(maxLineGap) not in (int, float):
            raise ValueError("maxLineGap must be a number")

        if not 0 <= maxLineGap <= 100:
            raise ValueError("maxLineGap must be between 0 and 100")

        theta = np.deg2rad(theta)

        self.image = houghTransform(self.image,rho,theta,threshold,minLineLength,maxLineGap)

        return self.image
    

    def labeling(self, threshold=10):

        connectivity=8
        alpha=0.3

        if type(threshold) not in (int, float):
            raise ValueError("threshold must be a number")

        if not 0 <= threshold <= 100:
            raise ValueError("threshold must be between 0 and 100")

        #4連結・8連結 / 透過パラメータを調整する場合はこの項目を外して引数に追加すればよい
        #if type(connectivity) is not int:
        #    raise ValueError("connectivity must be an integer")

        #if connectivity not in (4, 8):
        #    raise ValueError("connectivity must be 4 or 8")

        #if type(alpha) not in (int, float):
        #    raise ValueError("alpha must be a number")

        #if not 0 <= alpha <= 1:
        #    raise ValueError("alpha must be between 0 and 1")

        self.image = labeling(
            self.image,
            threshold,
            connectivity,
            alpha
        )

        return self.image