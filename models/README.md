# Model Upload Directory

Place your **Kaggle-trained, exported model** here before starting the backend.

## Supported Formats

| Format | File Name | Notes |
|--------|-----------|-------|
| TFLite | `model.tflite` | **Preferred** for edge / CPU inference |
| ONNX | `model.onnx` | Use if you have an ONNXRuntime backend |
| PyTorch | `model.pth` | Only if backend has `torch` installed |

## Expected Input / Output Signature

The backend inference pipeline expects your model to accept:
- **Input**: `(1, 30, 63)` float32 — batch of 1, 30 timesteps, 63 hand landmarks (21 points × 3 coords)
- **Output**: `(1, num_classes)` float32 logits or softmax probabilities

## Steps from Kaggle

1. Train your model in the Kaggle notebook.
2. Run the export cell:
   ```python
   # In your Kaggle notebook
   import torch
   from torch.utils.mobile_optimizer import optimize_for_mobile

   # Export to ONNX
   dummy = torch.randn(1, 30, 63)
   torch.onnx.export(model, dummy, "model.onnx", 
                     input_names=["landmarks"], 
                     output_names=["logits"],
                     dynamic_axes={"landmarks": {0: "batch"}})

   # OR convert ONNX → TFLite using ai-edge-torch / onnx2tf
   ```
3. Download the `.tflite` or `.onnx` file.
4. Copy it into this folder and rename to `model.tflite` (or adjust `MODEL_PATH` in backend config).

## Do Not Commit Models

Model binaries are ignored by `.gitignore`. Never commit large `.tflite`/`.onnx` files to Git.
