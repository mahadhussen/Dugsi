"""Makes public/models/tajweed-v2-u8.onnx from the publisher's fp32 graph
(onnx/model-fp32.onnx in Hisnlabs/tajweed-v2 @ b3b0503d, Apache-2.0), with only
MatMul and Gemm in 8 bits. The publisher's own int8 file holds ConvInteger,
which onnxruntime-web cannot run. The same file every time: its SHA-256 is in
lib/listen/tajweed-model.ts.

  pip install onnx==1.24.0 onnxruntime==1.32.0
  python scripts/tajweed/quantize.py model-fp32.onnx public/models/tajweed-v2-u8.onnx
"""
import hashlib, sys
from onnxruntime.quantization import QuantType, quantize_dynamic

quantize_dynamic(sys.argv[1], sys.argv[2], op_types_to_quantize=["MatMul", "Gemm"], weight_type=QuantType.QUInt8)
print(hashlib.sha256(open(sys.argv[2], "rb").read()).hexdigest())
