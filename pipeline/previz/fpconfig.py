import os
import sys

sys.path.insert(0, os.path.join(os.environ["FORMPROMO_REPO"], "pipeline") if os.environ.get("FORMPROMO_REPO") else os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import APP_LOGO, APP_REPO, AUDIO, CAPTURE, DELIVER, FILM, PREVIZ, REC, SRC, WORKSPACE
