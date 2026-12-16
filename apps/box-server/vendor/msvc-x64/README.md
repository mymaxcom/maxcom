# Visual C++ runtime, x64 (app-local)

Five redistributable files of the Microsoft Visual C++ 2015-2022 Redistributable (x64), version 14.44.35211.0, Microsoft-signed, unchanged.

Why: ONNX Runtime (the preacher framing) imports MSVCP140, MSVCP140_1, MSVCP140_ATOMIC_WAIT, VCRUNTIME140 and VCRUNTIME140_1. A Windows box can carry only the 2015 runtime (14.0.x), and then `onnxruntime_binding.node` fails to load ("The specified module could not be found") and the framing stays off. The release build copies these files beside the binding in `node_modules/onnxruntime-node/bin/napi-v6/win32/x64/` (app-local deployment, allowed by Microsoft for these files). They are used by the Windows package only.

`scripts/build-release.ps1` checks each file against the SHA-256 below and stops if one differs.

| File | SHA-256 |
|---|---|
| msvcp140.dll | 0f885b509a685d2bbfa652fed26b5fb31d88fbdab0a978c641d1c7b8aa460aa9 |
| msvcp140_1.dll | bfad5aef4c63a669e3c140655cdfdf395b6c979b400a447bd5dcb65ed8826c3d |
| msvcp140_atomic_wait.dll | 640b2aefced484d0368eea5bdd06addd0658a3a70a49256e560d6923b404a479 |
| vcruntime140.dll | d5e4d9a3e835fa679450145d6a7d94e36573a509317111904d9b3712c30d9066 |
| vcruntime140_1.dll | 1f2d41c4aa5db0bc33ebf7b66d72943a817d7ce6cbe880502a9403823633093f |
