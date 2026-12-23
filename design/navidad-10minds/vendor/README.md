# Vendored library

| Field | Value |
| --- | --- |
| Name | three (three.js) |
| Version | 0.170.0 |
| File | `three.0.170.0.classic.min.js` |
| Source URL | https://registry.npmjs.org/three/-/three-0.170.0.tgz (`package/build/three.module.min.js`) |
| sha256 (this file) | `f2a08a74d6d8985ed5c2f2df8b3b1204f207da4e1f9bcb7ebe32f13ebd239f6b` |
| sha256 (upstream file) | `08fd7545d13d2c7fb65ab691530a802dafefd638596501854f267d0fb13c39e7` |
| License | MIT, see `LICENSE-three.txt` |

Local change: the upstream ES module is wrapped in a function and its final `export {...}`
is assigned to `globalThis.THREE`. The design canvas sandboxes artboards with an opaque
origin, which blocks ES module imports but allows classic scripts.

## Embedded artwork

The technology logos inside the spheres come from devicon v2.16.0 (MIT, see `LICENSE-devicon.txt`),
embedded as data URIs in the artboard. Each logo remains a trademark of its owner. The 10Minds logo
comes from https://10minds.org/assets/images/logos/10MINDS_blanco.png.
