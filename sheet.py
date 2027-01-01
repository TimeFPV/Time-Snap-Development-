import cv2,numpy as np,sys
i=[cv2.resize(cv2.imread(f),(960,570),interpolation=cv2.INTER_AREA) for f in sys.argv[2:]]
if len(i)%2:i.append(i[-1]*0)
cv2.imwrite(sys.argv[1],np.vstack([np.hstack(i[k:k+2]) for k in range(0,len(i),2)]))
