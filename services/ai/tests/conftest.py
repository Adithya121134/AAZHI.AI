import sys
import os

# Ensure both workspace root and services/ai are in sys.path
root_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../.."))
service_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))

if root_dir not in sys.path:
    sys.path.insert(0, root_dir)
if service_dir not in sys.path:
    sys.path.insert(0, service_dir)
