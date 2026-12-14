# Third-party components (box server)

| Component | Version | Licence | Used for |
|---|---|---|---|
| adhan (batoulapps/adhan-js) | 4.4.6 | MIT | Local prayer time calculation (`src/prayer/calc.ts`), box only, fully offline |
| css-tree (csstree/csstree) | 3.2.1 | MIT | Parsing uploaded theme files (`src/themes/cssCheck.ts`), box only; its dependencies mdn-data 2.27.1 (CC0-1.0) and source-map-js 1.2.2 (BSD-3-Clause) |
| jpeg-js (jpeg-js/jpeg-js) | 0.4.4 | BSD-3-Clause | Decoding and drawing again every uploaded JPEG (pictures, and the pictures inside a theme file: `src/imageResize.ts`, `src/themes/validate.ts`), box only |
| pngjs (pngjs/pngjs) | 7.0.0 | MIT | Decoding and drawing again every uploaded PNG (pictures, and the pictures inside a theme file: `src/imageResize.ts`, `src/themes/validate.ts`), box only |
| onnxruntime-node (microsoft/onnxruntime) | 1.31.1 | MIT | Running the person model of the automatic framing in a detector process of its own (`src/live/framing/nativeOrt.ts`), box only, Windows x64 CPU, fully offline; only its native binding and runtime library are shipped |
| YOLOX-Nano model `yolox_nano.onnx` (Megvii-BaseDetection/YOLOX) | 0.1.1rc0 | Apache-2.0 | Finding the preacher in the camera picture (`models/yolox_nano.onnx`, SHA-256 pinned in `src/live/framing/modelCheck.ts`), box only, Windows only, unchanged |
